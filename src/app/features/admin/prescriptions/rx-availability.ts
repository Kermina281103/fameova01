import { Observable, catchError, forkJoin, map, of, switchMap } from 'rxjs';

import { MedicineBatchDto } from '../../../core/models/medicine.model';
import { ProductResponseDto } from '../../../core/models/product.model';
import { PrescriptionItemDto } from '../../../core/models/prescription.model';
import { daysFromToday, expiryDay } from '../../../core/utils/calendar';
import { AdminMedicineBatchService } from '../data/admin-medicine-batch.service';
import { AdminProductService } from '../data/admin-product.service';

export type Availability = 'available' | 'partial' | 'out' | 'alternative';

/** Live stock of one selected product, read from the real product / batch endpoints */
export interface ItemStock {
  productId: number;
  imageUrl: string | null;
  isMedicine: boolean;
  /** Product.Stock (all batches, expired included) */
  stock: number;
  /** What can really be sold: non-expired batch units for a medicine (sales never use expired batches) */
  sellable: number;
  batchCount: number;
  expiredUnits: number;
  /** Other sizes / concentrations of the same product that are in stock (ProductGroup variants) */
  alternatives: { id: number; label: string; stock: number; price: number }[];
}

export function availabilityOf(quantity: number, s: ItemStock | undefined): Availability | null {
  if (!s) return null;
  if (s.sellable >= quantity) return 'available';
  if (s.sellable > 0) return 'partial';
  return s.alternatives.length ? 'alternative' : 'out';
}

/** One request per product (+ its batches for a medicine). A product that can't be read is left out. */
export function loadItemStock(
  items: PrescriptionItemDto[],
  products: AdminProductService,
  batches: AdminMedicineBatchService,
): Observable<Map<number, ItemStock>> {
  if (!items.length) return of(new Map());
  return forkJoin(
    items.map((i) =>
      products.get(i.productId).pipe(
        switchMap((p) =>
          p.isMedicine
            ? batches.list({ pageIndex: 1, pageSize: 100, medicineId: p.id }).pipe(
                map((page) => toStock(p, page.items)),
                catchError(() => of(toStock(p, null))),
              )
            : of(toStock(p, null)),
        ),
        catchError(() => of(null)),
      ),
    ),
  ).pipe(map((list) => new Map(list.filter((s): s is ItemStock => !!s).map((s) => [s.productId, s]))));
}

function toStock(p: ProductResponseDto, list: MedicineBatchDto[] | null): ItemStock {
  const stock = p.isDeleted ? 0 : p.stock;
  let sellable = stock;
  let expired = 0;
  if (list) {
    const isExpired = (b: MedicineBatchDto) => {
      const day = expiryDay(b.expiryDate);
      return !day || daysFromToday(day) <= 0;
    };
    expired = list.filter(isExpired).reduce((s, b) => s + b.quantity, 0);
    sellable = Math.min(stock, list.filter((b) => !isExpired(b)).reduce((s, b) => s + b.quantity, 0));
  }
  return {
    productId: p.id,
    imageUrl: p.imageUrl,
    isMedicine: !!p.isMedicine,
    stock,
    sellable: Math.max(0, sellable),
    batchCount: list?.length ?? 0,
    expiredUnits: expired,
    alternatives: (p.variants ?? [])
      .filter((v) => v.id !== p.id && v.stock > 0)
      .map((v) => ({ id: v.id, label: v.variantLabel ?? '', stock: v.stock, price: v.price })),
  };
}
