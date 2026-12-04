import { Component, computed, inject, input, output, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Observable, map, of, switchMap } from 'rxjs';

import { TranslationKey } from '../../../core/i18n/translations';
import { ProductResponseDto } from '../../../core/models/product.model';
import { PrescriptionItemDto } from '../../../core/models/prescription.model';
import { Loadable, toLoadable } from '../../../core/utils/loadable';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Price } from '../../../shared/ui/price/price.component';
import { AdminProductService } from '../data/admin-product.service';
import { Availability, ItemStock, availabilityOf } from './rx-availability';

export interface QtyChange {
  item: PrescriptionItemDto;
  quantity: number;
}
export interface AddRequest {
  productId: number;
  quantity: number;
}

/**
 * The medicines the pharmacist selects for a prescription (saved on the prescription by the backend:
 * addItem / updateItem / removeItem). Shows live stock and an availability state per line.
 * It only displays and emits: the page runs the commands and reloads.
 */
@Component({
  selector: 'app-rx-medicines',
  imports: [TranslatePipe, Price],
  templateUrl: './rx-medicines.component.html',
  styleUrls: ['./rx-medicines.component.css', './rx-medicines-add.css'],
})
export class RxMedicines {
  private readonly products = inject(AdminProductService);

  readonly items = input.required<PrescriptionItemDto[]>();
  /** productId -> live stock (missing = still loading / unreadable) */
  readonly stock = input<Map<number, ItemStock> | null>(null);
  readonly editable = input(false);
  readonly busy = input(false);

  readonly changeQty = output<QtyChange>();
  readonly remove = output<PrescriptionItemDto>();
  readonly add = output<AddRequest>();

  protected readonly availabilityOf = availabilityOf;
  protected readonly stateKeys: Record<Availability, TranslationKey> = {
    available: 'rxm.state.available',
    partial: 'rxm.state.partial',
    out: 'rxm.state.out',
    alternative: 'rxm.state.alternative',
  };
  protected readonly whyKeys: Record<Availability, TranslationKey> = {
    available: 'rxm.state.available',
    partial: 'rxm.why.partial',
    out: 'rxm.why.out',
    alternative: 'rxm.why.alternative',
  };
  protected readonly errKeys: Record<'qtyInvalid' | 'qtyOver', TranslationKey> = { qtyInvalid: 'rxm.qtyInvalid', qtyOver: 'rxm.qtyOver' };
  /** item id being edited -> typed quantity */
  protected readonly draft = signal<Record<number, string>>({});

  protected stockOf(i: PrescriptionItemDto): ItemStock | undefined {
    return this.stock()?.get(i.productId);
  }

  protected state(i: PrescriptionItemDto): Availability | null {
    return availabilityOf(i.quantity, this.stockOf(i));
  }

  protected setDraft(id: number, value: string): void {
    this.draft.update((d) => ({ ...d, [id]: value }));
  }

  /** −/+ next to the quantity: changes the draft; Save (or Enter) stores it */
  protected bump(i: PrescriptionItemDto, delta: number): void {
    const current = Number(this.draft()[i.id] ?? i.quantity);
    const next = Math.max(1, (Number.isInteger(current) ? current : i.quantity) + delta);
    this.setDraft(i.id, String(next));
  }

  private shown(i: PrescriptionItemDto): number {
    return Number(this.draft()[i.id] ?? i.quantity);
  }

  protected atMin(i: PrescriptionItemDto): boolean {
    return this.shown(i) <= 1;
  }

  protected atMax(i: PrescriptionItemDto): boolean {
    const s = this.stockOf(i);
    return !!s && this.shown(i) >= s.sellable;
  }

  /** a valid whole number, 1..sellable */
  protected draftError(i: PrescriptionItemDto): 'qtyInvalid' | 'qtyOver' | null {
    const raw = this.draft()[i.id];
    if (raw === undefined) return null;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1) return 'qtyInvalid';
    const s = this.stockOf(i);
    return s && n > s.sellable ? 'qtyOver' : null;
  }

  protected saveQty(i: PrescriptionItemDto): void {
    const raw = this.draft()[i.id];
    if (raw === undefined || this.draftError(i)) return;
    const n = Number(raw);
    this.draft.update((d) => {
      const { [i.id]: _, ...rest } = d;
      return rest;
    });
    if (n !== i.quantity) this.changeQty.emit({ item: i, quantity: n });
  }

  // ---------- add a product ----------
  private readonly term = signal<string | null>(null);
  protected readonly results = toSignal(
    toObservable(this.term).pipe(
      switchMap((t): Observable<Loadable<ProductResponseDto[]> | null> =>
        t === null
          ? of(null)
          : toLoadable(this.products.list({ pageIndex: 1, pageSize: 8, search: t }).pipe(map((p) => p.items.filter((x) => !x.isDeleted)))),
      ),
    ),
    { initialValue: null },
  );
  protected readonly chosen = signal<ProductResponseDto | null>(null);
  protected readonly addQty = signal('1');
  protected readonly already = computed(() => new Set(this.items().map((i) => i.productId)));
  protected readonly addError = computed<'qtyInvalid' | 'qtyOver' | null>(() => {
    const p = this.chosen();
    const n = Number(this.addQty());
    if (!p) return null;
    if (!Number.isInteger(n) || n < 1) return 'qtyInvalid';
    return n > p.stock ? 'qtyOver' : null;
  });

  protected search(value: string): void {
    this.chosen.set(null);
    this.term.set(value.trim());
  }

  protected choose(p: ProductResponseDto): void {
    this.chosen.set(p);
    this.addQty.set('1');
  }

  protected confirmAdd(): void {
    const p = this.chosen();
    if (!p || this.addError()) return;
    this.add.emit({ productId: p.id, quantity: Number(this.addQty()) });
    this.chosen.set(null);
    this.term.set(null);
  }
}
