import { of } from 'rxjs';
import { OrderListItemDto, OrderStatus } from '../../../core/models/order.model';
import { addDays, startOfDay, toDateInput } from '../../../core/utils/calendar';
import { fetchAllPages } from '../../../core/utils/paging';
import { niceTicks, percentChange } from '../dashboard/charts/format';
import { autoGranularity, bucketStart, computeInventory, computeKpis, computeSales } from './admin-analytics.service';

/** An order created at local noon `daysAgo` days before today */
function order(id: number, daysAgo: number, status: OrderStatus, total: number): OrderListItemDto {
  const local = addDays(startOfDay(new Date()), -daysAgo);
  local.setHours(12);
  return {
    id,
    orderDate: local.toISOString().replace('Z', ''), // backend style: UTC without a zone
    orderStatus: status,
    paymentStatus: 'Pending',
    paymentMethod: null,
    source: 'Cart',
    total,
    customerName: null,
  };
}

describe('dashboard analytics (browser calculations)', () => {
  const orders = [
    order(1, 0, 'Delivered', 100),
    order(2, 0, 'Pending', 999), // not confirmed: no revenue
    order(3, 1, 'Processing', 50),
    order(4, 3, 'Cancelled', 70), // not confirmed
    order(5, 10, 'Shipped', 200),
  ];

  it('counts revenue from confirmed orders only', () => {
    const today = startOfDay(new Date());
    const s = computeSales(orders, addDays(today, -6), today, 'day');
    expect(s.current.revenue).toBe(150);
    expect(s.current.confirmedOrders).toBe(2);
    expect(s.current.totalOrders).toBe(4);
    expect(s.current.averageOrderValue).toBe(75);
    expect(s.statusCounts.Pending).toBe(1);
    expect(s.statusCounts.Cancelled).toBe(1);
  });

  it('compares with the previous period of the same length', () => {
    const today = startOfDay(new Date());
    const s = computeSales(orders, addDays(today, -6), today, 'day');
    expect(s.previous.revenue).toBe(200); // order 5, 10 days ago
  });

  it('creates one bucket per day, empty days included', () => {
    const today = startOfDay(new Date());
    const s = computeSales(orders, addDays(today, -6), today, 'day');
    expect(s.series.length).toBe(7);
    expect(s.series[s.series.length - 1].revenue).toBe(100);
    expect(s.series[s.series.length - 2].revenue).toBe(50);
    expect(s.series[0].revenue).toBe(0);
  });

  it('computes today / yesterday KPIs', () => {
    const k = computeKpis(orders);
    expect(k.today).toBe(100);
    expect(k.yesterday).toBe(50);
    expect(k.allTimeRevenue).toBe(350);
    expect(k.allTimeOrders).toBe(5);
  });

  it('picks the chart granularity from the range length', () => {
    const d = new Date(2026, 0, 1);
    expect(autoGranularity(d, addDays(d, 29))).toBe('day');
    expect(autoGranularity(d, addDays(d, 89))).toBe('week');
    expect(autoGranularity(d, addDays(d, 364))).toBe('month');
  });

  it('starts weeks on Saturday', () => {
    const wednesday = new Date(2026, 10, 18); // Wed 18 Nov 2026
    expect(toDateInput(bucketStart(wednesday, 'week'))).toBe('2026-11-14');
  });

  it('summarises inventory and batch expiry', () => {
    const inv = computeInventory(
      [
        { id: 1, name: 'A', stock: 0, isDeleted: false },
        { id: 2, name: 'B', stock: 4, isDeleted: false },
        { id: 3, name: 'C', stock: 120, isDeleted: false },
        { id: 4, name: 'D', stock: 9, isDeleted: true },
      ],
      [
        { id: 1, medicineId: 2, medicineName: 'B', batchNumber: 'X1', expiryDate: toDateInput(addDays(new Date(), -2)), quantity: 3 },
        { id: 2, medicineId: 3, medicineName: 'C', batchNumber: 'X2', expiryDate: toDateInput(addDays(new Date(), 20)), quantity: 10 },
        { id: 3, medicineId: 3, medicineName: 'C', batchNumber: 'X3', expiryDate: toDateInput(addDays(new Date(), 400)), quantity: 110 },
        { id: 4, medicineId: 3, medicineName: 'C', batchNumber: 'X4', expiryDate: toDateInput(addDays(new Date(), -9)), quantity: 0 },
      ],
    );
    expect(inv.totalMedicines).toBe(3);
    expect(inv.totalUnits).toBe(124);
    expect(inv.outOfStockCount).toBe(1);
    expect(inv.lowStock.map((m) => m.name)).toEqual(['B']);
    expect(inv.expiredBatches.map((b) => b.batchNumber)).toEqual(['X1']); // X4 is empty
    expect(inv.expiringBatches.map((b) => b.batchNumber)).toEqual(['X2']);
  });
});

describe('chart helpers', () => {
  it('makes round ticks that cover the maximum', () => {
    expect(niceTicks(930)).toEqual([0, 250, 500, 750, 1000]);
    expect(niceTicks(0)).toEqual([0, 1]);
    expect(niceTicks(2, 4, true)).toEqual([0, 1, 2]); // counts: whole steps only
  });

  it('returns null growth when there is nothing to compare with', () => {
    expect(percentChange(50, 0)).toBeNull();
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(150, 100)).toBe(50);
  });
});

describe('fetchAllPages', () => {
  it('reads every page and stops at the last one', (done) => {
    const calls: number[] = [];
    fetchAllPages((pageIndex) => {
      calls.push(pageIndex);
      return of({ items: [pageIndex], pageNumber: pageIndex, pageSize: 1, totalCount: 3, totalPage: 3 });
    }).subscribe((all) => {
      expect(all.items).toEqual([1, 2, 3]);
      expect(all.complete).toBeTrue();
      expect(calls).toEqual([1, 2, 3]);
      done();
    });
  });

  it('reports an incomplete read when the page cap is hit', (done) => {
    fetchAllPages((pageIndex) => of({ items: [pageIndex], pageNumber: pageIndex, pageSize: 1, totalCount: 9, totalPage: 9 }), 2).subscribe((all) => {
      expect(all.items).toEqual([1, 2]);
      expect(all.complete).toBeFalse();
      done();
    });
  });
});
