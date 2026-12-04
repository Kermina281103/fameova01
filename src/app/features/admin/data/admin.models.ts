import { OrderStatus, PaymentMethod, PaymentStatus } from '../../../core/models/order.model';
import { ProductSort } from '../../../core/models/product.model';

/**
 * What the admin forms send. The services turn these into multipart FormData
 * with the exact field names of the backend DTOs.
 */

/** Famenova.Shared/Dtos/Category/CreateCategoryDto.cs + UpdateCategoryDto.cs */
export interface CategoryFormValue {
  name: string;
  description: string;
  /** Create: null = add at the end. Update: null = keep the current position (backend: 0) */
  displayOrder: number | null;
  /** Update only */
  isActive: boolean;
  /** null = no new image */
  image: File | null;
}

/** Famenova.Shared/Dtos/Product/CreateProductDto.cs + UpdateProductDto.cs */
export interface ProductFormValue {
  name: string;
  price: number;
  /** Create only: UpdateAsync in the backend ignores Stock (use increase/adjust instead) */
  stock: number;
  description: string;
  categoryId: number;
  /** "Size of product #12". Update: 0 = remove from the group, null = no change */
  productGroupId: number | null;
  variantLabel: string;
  image: File | null;
  /** Purchase cost of one unit (D5). null = not recorded / unchanged */
  purchaseCost: number | null;
}

/** GET /api/Category?search&sort&pageIndex&pageSize */
export interface CategoryQuery {
  pageIndex: number;
  pageSize: number;
  search?: string;
}

/** GET /api/product/get-all */
export interface AdminProductQuery {
  pageIndex: number;
  pageSize: number;
  search?: string;
  categoryId?: number | null;
  sort?: ProductSort;
}

/**
 * GET /api/Order/getAll  (Famenova.Application/Specifications/param/OrderSpecParams.cs)
 * sort: OrderSpecification.ApplySort (lower-case values). '' = order date, oldest first.
 */
export type AdminOrderSort = '' | 'total' | 'totaldesc' | 'orderstatus' | 'paymentstatus';

export interface AdminOrderQuery {
  pageIndex: number;
  pageSize: number;
  orderStatus?: OrderStatus | null;
  paymentStatus?: PaymentStatus | null;
  paymentMethod?: PaymentMethod | null;
  customerId?: number | null;
  search?: string;
  sort?: AdminOrderSort;
}

/** Puts every non-empty value into HttpParams-friendly pairs */
export function cleanParams(query: object): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') continue;
    out[key] = typeof value === 'string' ? value.trim() : (value as number);
  }
  return out;
}