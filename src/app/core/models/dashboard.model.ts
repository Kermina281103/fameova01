import { OrderStatus } from './order.model';

// =====================================================================
// Expected responses of the analytics endpoints the backend still has to
// build (BACKEND_ISSUES.md D1..D4). All wrapped in ApiResponse<T>.
// Dates: ISO yyyy-MM-dd, bucketed in Africa/Cairo time by the backend.
// =====================================================================

export type TrendGranularity = 'day' | 'week' | 'month';

/** D1 — GET /api/Dashboard/sales?from=yyyy-MM-dd&to=yyyy-MM-dd&groupBy=day|week|month */
export interface SalesAnalyticsDto {
  from: string;
  to: string;
  /** Sum of Order.Total for confirmed orders (Processing, Shipped, Delivered) in the range */
  revenue: number;
  /** Count of confirmed orders in the range */
  confirmedOrders: number;
  /** Count of ALL orders created in the range (any status) */
  totalOrders: number;
  /** revenue / confirmedOrders (0 when none) */
  averageOrderValue: number;
  /** Same numbers for the previous period of equal length, immediately before `from` */
  previous: { revenue: number; confirmedOrders: number; totalOrders: number; averageOrderValue: number };
  /** One point per bucket, including empty buckets (revenue 0) */
  series: { bucketStart: string; revenue: number; confirmedOrders: number; totalOrders: number }[];
}

/** D2 — GET /api/Dashboard/kpis (no parameters; "today" in Africa/Cairo) */
export interface RevenueKpisDto {
  today: number;
  yesterday: number;
  last7Days: number;
  previous7Days: number;
  monthToDate: number;
  /** previous month, same number of days */
  previousMonthToDate: number;
  allTimeRevenue: number;
  allTimeOrders: number;
}

/** D2b — GET /api/Dashboard/order-status?from&to : count per OrderStatus in the range */
export type OrderStatusCountsDto = Record<OrderStatus, number>;

/** D3 — GET /api/Dashboard/inventory?lowStock=10&expiringDays=60&take=5 */
export interface InventoryAnalyticsDto {
  totalMedicines: number;
  totalUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  lowStock: StockLineDto[];
  outOfStock: StockLineDto[];
  highestStock: StockLineDto[];
  lowestStock: StockLineDto[];
  expiringBatches: BatchLineDto[];
  expiredBatches: BatchLineDto[];
}
export interface StockLineDto {
  medicineId: number;
  name: string;
  stock: number;
}
export interface BatchLineDto {
  batchId: number;
  medicineId: number;
  medicineName: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
}

/** D4 — GET /api/Dashboard/top-products?from&to&take=10 (needs OrderItems; confirmed orders only) */
export interface TopProductsDto {
  products: { productId: number; name: string; isMedicine: boolean; unitsSold: number; revenue: number }[];
  categories: { categoryId: number; name: string; unitsSold: number; revenue: number }[];
}

/** D5 — GET /api/Dashboard/profit?from&to (gross profit from the cost of the goods actually sold) */
export interface ProfitDto {
  from: string;
  to: string;
  /** Item revenue of confirmed orders (delivery fees excluded) */
  revenue: number;
  /** Revenue of the lines whose cost is known: the base of the profit */
  costedRevenue: number;
  costOfGoods: number;
  grossProfit: number;
  /** null when nothing in the period has a known cost */
  marginPercent: number | null;
  uncostedRevenue: number;
  uncostedLines: number;
  /** 100 = every sale of the period has a known cost */
  coveragePercent: number;
  missingCostProducts: { productId: number; name: string; isMedicine: boolean; unitsSold: number; revenue: number }[];
  /** Batches in stock with no unit cost: their future sales won't be costed */
  batchesWithoutCost: number;
  /** Regular products with no purchase cost */
  productsWithoutCost: number;
}

// =====================================================================
// View models used by the dashboard (same shape whatever the source)
// =====================================================================

export interface TrendPoint {
  /** local start of the bucket */
  start: Date;
  revenue: number;
  orders: number;
}

export interface PeriodNumbers {
  revenue: number;
  confirmedOrders: number;
  totalOrders: number;
  averageOrderValue: number;
}

export interface SalesView {
  current: PeriodNumbers;
  previous: PeriodNumbers;
  series: TrendPoint[];
  granularity: TrendGranularity;
  statusCounts: Record<OrderStatus, number>;
}

export interface KpiView {
  today: number;
  yesterday: number;
  last7Days: number;
  previous7Days: number;
  monthToDate: number;
  previousMonthToDate: number;
  allTimeRevenue: number;
  allTimeOrders: number;
}

/** Where the numbers came from (shown under the dashboard, never hidden) */
export interface DataSource {
  kind: 'server' | 'browser';
  /** browser mode: how many orders were read, and whether that was all of them */
  ordersRead?: number;
  ordersTotal?: number;
  complete?: boolean;
}
