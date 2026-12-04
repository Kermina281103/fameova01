import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { BACKEND_FEATURES } from '../../../core/config/backend-features';
import { ApiResponse } from '../../../core/http/api-model';
import { unwrapApi } from '../../../core/http/unwrap-api';
import {
  InventoryAnalyticsDto,
  KpiView,
  OrderStatusCountsDto,
  PeriodNumbers,
  ProfitDto,
  RevenueKpisDto,
  SalesAnalyticsDto,
  SalesView,
  TopProductsDto,
  TrendGranularity,
  TrendPoint,
} from '../../../core/models/dashboard.model';
import { EXPIRY_WARNING_DAYS, LOW_STOCK_THRESHOLD } from '../../../core/models/medicine.model';
import { OrderListItemDto, OrderStatus } from '../../../core/models/order.model';
import { addDays, daysFromToday, expiryDay, startOfDay, toDateInput } from '../../../core/utils/calendar';
import { parseUtc } from '../../../core/utils/date';
import { AllPages, fetchAllPages } from '../../../core/utils/paging';
import { AdminMedicineBatchService } from './admin-medicine-batch.service';
import { AdminMedicineService } from './admin-medicine.service';
import { AdminOrderService } from './admin-order.service';

/**
 * Revenue = Order.Total of CONFIRMED orders: the order passed payment/confirmation and the stock
 * was committed (Order.IsStockCommitted in the backend). Pending, Cancelled and Returned don't count.
 * Orders are attributed to their OrderDate.
 */
export const CONFIRMED: readonly OrderStatus[] = ['Processing', 'Shipped', 'Delivered'];
export const ORDER_STATUSES: readonly OrderStatus[] = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];

/** Browser mode reads at most 40 pages x 50 orders (the API caps pageSize at 50) */
const ORDER_PAGES_CAP = 40;

/**
 * Dashboard numbers.
 *
 * - BACKEND_FEATURES.dashboardAnalytics = true: every number comes from /api/Dashboard/* (D1..D4).
 * - Today: the backend has no analytics endpoint, so sales/orders/inventory are computed IN THE
 *   BROWSER from the real list endpoints (orders, medicines, batches). Best-sellers and top
 *   categories need order items, which no list returns: they stay "unavailable".
 */
@Injectable({ providedIn: 'root' })
export class AdminAnalyticsService {
  private readonly http = inject(HttpClient);
  private readonly orders = inject(AdminOrderService);
  private readonly medicines = inject(AdminMedicineService);
  private readonly batches = inject(AdminMedicineBatchService);
  private readonly baseUrl = `${environment.apiUrl}/Dashboard`;

  readonly serverMode = BACKEND_FEATURES.dashboardAnalytics;

  // ---------------- browser mode ----------------

  /** Every order (newest data included), read page by page */
  loadAllOrders(): Observable<AllPages<OrderListItemDto>> {
    return fetchAllPages((pageIndex) => this.orders.list({ pageIndex, pageSize: 50 }), ORDER_PAGES_CAP);
  }

  /** Inventory snapshot from /api/Medicine + /api/MedicineBatch */
  loadInventoryFromLists(): Observable<InventoryAnalyticsDto> {
    if (this.serverMode) return this.inventory();
    return forkJoin([
      fetchAllPages((pageIndex) => this.medicines.list({ pageIndex, pageSize: 200 }), 25),
      fetchAllPages((pageIndex) => this.batches.list({ pageIndex, pageSize: 200, sort: 'expirydate' }), 25),
    ]).pipe(map(([meds, batches]) => computeInventory(meds.items, batches.items)));
  }

  // ---------------- server mode (D1..D4) ----------------

  sales(from: Date, to: Date, groupBy: TrendGranularity): Observable<SalesView> {
    const params = range(from, to).set('groupBy', groupBy);
    return forkJoin([
      this.http.get<ApiResponse<SalesAnalyticsDto>>(`${this.baseUrl}/sales`, { params }).pipe(unwrapApi()),
      this.http.get<ApiResponse<OrderStatusCountsDto>>(`${this.baseUrl}/order-status`, { params: range(from, to) }).pipe(unwrapApi()),
    ]).pipe(
      map(([s, statusCounts]) => ({
        current: { revenue: s.revenue, confirmedOrders: s.confirmedOrders, totalOrders: s.totalOrders, averageOrderValue: s.averageOrderValue },
        previous: s.previous,
        granularity: groupBy,
        series: s.series.map((p) => ({ start: new Date(`${p.bucketStart}T00:00:00`), revenue: p.revenue, orders: p.totalOrders })),
        statusCounts: { ...emptyStatusCounts(), ...statusCounts },
      })),
    );
  }

  kpis(): Observable<KpiView> {
    return this.http.get<ApiResponse<RevenueKpisDto>>(`${this.baseUrl}/kpis`).pipe(unwrapApi());
  }

  inventory(): Observable<InventoryAnalyticsDto> {
    const params = new HttpParams().set('lowStock', LOW_STOCK_THRESHOLD).set('expiringDays', EXPIRY_WARNING_DAYS).set('take', 5);
    return this.http.get<ApiResponse<InventoryAnalyticsDto>>(`${this.baseUrl}/inventory`, { params }).pipe(unwrapApi());
  }

  /** D5 — never estimated: lines without a recorded cost are reported, not guessed */
  profit(from: Date, to: Date): Observable<ProfitDto> {
    return this.http.get<ApiResponse<ProfitDto>>(`${this.baseUrl}/profit`, { params: range(from, to) }).pipe(unwrapApi());
  }

  topProducts(from: Date, to: Date): Observable<TopProductsDto> {
    return this.http
      .get<ApiResponse<TopProductsDto>>(`${this.baseUrl}/top-products`, { params: range(from, to).set('take', 10) })
      .pipe(unwrapApi());
  }
}

// =====================================================================
// Pure calculations (browser mode). Exported so they can be unit-tested.
// =====================================================================

function range(from: Date, to: Date): HttpParams {
  return new HttpParams().set('from', toDateInput(from)).set('to', toDateInput(to));
}

export function emptyStatusCounts(): Record<OrderStatus, number> {
  return { Pending: 0, Processing: 0, Shipped: 0, Delivered: 0, Cancelled: 0, Returned: 0 };
}

export function autoGranularity(from: Date, to: Date): TrendGranularity {
  const days = Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000) + 1;
  return days <= 31 ? 'day' : days <= 180 ? 'week' : 'month';
}

/** Start of the bucket a day belongs to (weeks start on Saturday, as in Egypt) */
export function bucketStart(date: Date, granularity: TrendGranularity): Date {
  const day = startOfDay(date);
  if (granularity === 'day') return day;
  if (granularity === 'week') return addDays(day, -((day.getDay() + 1) % 7));
  return new Date(day.getFullYear(), day.getMonth(), 1);
}

function nextBucket(start: Date, granularity: TrendGranularity): Date {
  if (granularity === 'day') return addDays(start, 1);
  if (granularity === 'week') return addDays(start, 7);
  return new Date(start.getFullYear(), start.getMonth() + 1, 1);
}

interface DatedOrder {
  time: number;
  order: OrderListItemDto;
}

function dated(orders: OrderListItemDto[]): DatedOrder[] {
  return orders
    .map((order) => ({ time: parseUtc(order.orderDate), order }))
    .filter((o) => !Number.isNaN(o.time));
}

function numbersBetween(orders: DatedOrder[], from: Date, toExclusive: Date): PeriodNumbers {
  let revenue = 0;
  let confirmedOrders = 0;
  let totalOrders = 0;
  const a = from.getTime();
  const b = toExclusive.getTime();
  for (const { time, order } of orders) {
    if (time < a || time >= b) continue;
    totalOrders++;
    if (CONFIRMED.includes(order.orderStatus)) {
      confirmedOrders++;
      revenue += order.total;
    }
  }
  return { revenue, confirmedOrders, totalOrders, averageOrderValue: confirmedOrders ? revenue / confirmedOrders : 0 };
}

/** from / to are local calendar days, `to` included */
export function computeSales(all: OrderListItemDto[], from: Date, to: Date, granularity: TrendGranularity): SalesView {
  const orders = dated(all);
  const start = startOfDay(from);
  const endExclusive = addDays(startOfDay(to), 1);
  const lengthDays = Math.round((endExclusive.getTime() - start.getTime()) / 86_400_000);

  // one bucket per day/week/month, empty ones included (a gap in sales is information)
  const series: TrendPoint[] = [];
  const index = new Map<number, TrendPoint>();
  for (let b = bucketStart(start, granularity); b < endExclusive; b = nextBucket(b, granularity)) {
    const point = { start: b, revenue: 0, orders: 0 };
    series.push(point);
    index.set(b.getTime(), point);
  }

  const statusCounts = emptyStatusCounts();
  for (const { time, order } of orders) {
    if (time < start.getTime() || time >= endExclusive.getTime()) continue;
    statusCounts[order.orderStatus] = (statusCounts[order.orderStatus] ?? 0) + 1;
    const point = index.get(bucketStart(new Date(time), granularity).getTime());
    if (!point) continue;
    point.orders++;
    if (CONFIRMED.includes(order.orderStatus)) point.revenue += order.total;
  }

  return {
    current: numbersBetween(orders, start, endExclusive),
    previous: numbersBetween(orders, addDays(start, -lengthDays), start),
    series,
    granularity,
    statusCounts,
  };
}

export function computeKpis(all: OrderListItemDto[], now = new Date()): KpiView {
  const orders = dated(all);
  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const prevMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  // same number of days into the previous month (never past its end)
  const prevMonthEnd = new Date(today.getFullYear(), today.getMonth(), 1);
  const prevSameDay = addDays(prevMonthStart, today.getDate());
  const prevCut = prevSameDay < prevMonthEnd ? prevSameDay : prevMonthEnd;
  const rev = (a: Date, b: Date) => numbersBetween(orders, a, b).revenue;
  const all_ = numbersBetween(orders, new Date(0), new Date(8.64e15));

  return {
    today: rev(today, tomorrow),
    yesterday: rev(addDays(today, -1), today),
    last7Days: rev(addDays(today, -6), tomorrow),
    previous7Days: rev(addDays(today, -13), addDays(today, -6)),
    monthToDate: rev(monthStart, tomorrow),
    previousMonthToDate: rev(prevMonthStart, prevCut),
    allTimeRevenue: all_.revenue,
    allTimeOrders: all_.totalOrders,
  };
}

export function computeInventory(
  medicines: { id: number; name: string; stock: number; isDeleted: boolean }[],
  batches: { id: number; medicineId: number; medicineName: string; batchNumber: string; expiryDate: string; quantity: number }[],
): InventoryAnalyticsDto {
  const live = medicines.filter((m) => !m.isDeleted);
  const line = (m: { id: number; name: string; stock: number }) => ({ medicineId: m.id, name: m.name, stock: m.stock });
  const inStock = live.filter((m) => m.stock > 0);
  const low = inStock.filter((m) => m.stock <= LOW_STOCK_THRESHOLD).sort((a, b) => a.stock - b.stock);
  const out = live.filter((m) => m.stock <= 0).sort((a, b) => a.name.localeCompare(b.name));

  const withStock = batches.filter((b) => b.quantity > 0);
  const toLine = (b: (typeof batches)[number]) => ({
    batchId: b.id,
    medicineId: b.medicineId,
    medicineName: b.medicineName,
    batchNumber: b.batchNumber,
    expiryDate: b.expiryDate,
    quantity: b.quantity,
  });
  const daysLeft = (b: (typeof batches)[number]) => {
    const day = expiryDay(b.expiryDate);
    return day ? daysFromToday(day) : Number.POSITIVE_INFINITY;
  };

  return {
    totalMedicines: live.length,
    totalUnits: live.reduce((s, m) => s + Math.max(0, m.stock), 0),
    lowStockCount: low.length,
    outOfStockCount: out.length,
    lowStock: low.map(line),
    outOfStock: out.map(line),
    highestStock: [...inStock].sort((a, b) => b.stock - a.stock).slice(0, 5).map(line),
    lowestStock: [...inStock].sort((a, b) => a.stock - b.stock).slice(0, 5).map(line),
    expiredBatches: withStock.filter((b) => daysLeft(b) <= 0).map(toLine),
    expiringBatches: withStock.filter((b) => daysLeft(b) > 0 && daysLeft(b) <= EXPIRY_WARNING_DAYS).map(toLine),
  };
}
