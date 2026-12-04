import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, catchError, combineLatest, map, of, switchMap } from 'rxjs';

import { InventoryAnalyticsDto } from '../../../core/models/dashboard.model';
import { Loadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { AdminOrderService } from '../data/admin-order.service';
import { AdminPrescriptionService } from '../data/admin-prescription.service';

/** null = could not be counted (old backend / error): the tile shows "—" but still links */
interface Counts {
  newRx: number | null;
  repliedRx: number | null;
  pendingOrders: number | null;
  processingOrders: number | null;
}

/**
 * "Needs you today": what is waiting for the pharmacy, as big tappable tiles + quick actions.
 * Counts = totalCount of the existing list endpoints with pageSize 1 (no new API);
 * stock and expiry come from the dashboard's inventory snapshot (passed in).
 */
@Component({
  selector: 'app-today-tasks',
  imports: [RouterLink, TranslatePipe],
  template: `
    <section class="today" [attr.aria-label]="'today.title' | t">
      <h2>{{ 'today.title' | t }}</h2>
      @let c = counts();
      <div class="tiles">
        <a class="tile" [class.hot]="!!c?.newRx" routerLink="/admin/prescriptions" [queryParams]="{ status: 'PendingReview' }">
          <strong>{{ show(c?.newRx) }}</strong><span>{{ 'today.newRx' | t }}</span>
        </a>
        <a class="tile" [class.hot]="!!c?.repliedRx" routerLink="/admin/prescriptions" [queryParams]="{ status: 'NeedsClarification', replied: 'yes' }">
          <strong>{{ show(c?.repliedRx) }}</strong><span>{{ 'today.repliedRx' | t }}</span>
        </a>
        <a class="tile" routerLink="/admin/orders" [queryParams]="{ orderStatus: 'Pending' }">
          <strong>{{ show(c?.pendingOrders) }}</strong><span>{{ 'today.pendingOrders' | t }}</span>
        </a>
        <a class="tile" routerLink="/admin/orders" [queryParams]="{ orderStatus: 'Processing' }">
          <strong>{{ show(c?.processingOrders) }}</strong><span>{{ 'today.processingOrders' | t }}</span>
        </a>
        <a class="tile warn" routerLink="/admin/medicines">
          <strong>{{ show(stock().low) }}</strong><span>{{ 'today.lowStock' | t }}</span>
        </a>
        <a class="tile warn" routerLink="/admin/medicines">
          <strong>{{ show(stock().expiry) }}</strong><span>{{ 'today.expiring' | t }}</span>
        </a>
      </div>
      <div class="quick">
        <a routerLink="/admin/medicines/new" class="btn btn-primary">+ {{ 'medicine.new' | t }}</a>
        <a routerLink="/admin/products/new" class="btn btn-outline">+ {{ 'today.newProduct' | t }}</a>
        <a routerLink="/admin/medicines" class="btn btn-outline">{{ 'today.receiveBatch' | t }}</a>
      </div>
    </section>
  `,
  styles: `
    .today { display: grid; gap: var(--space-3); margin-bottom: var(--space-5); }
    h2 { margin: 0; font-size: var(--font-size-lg); }
    .tiles { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--space-3); }
    .tile { display: grid; gap: 2px; padding: var(--space-3) var(--space-4); border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); color: var(--color-text); text-decoration: none; }
    .tile strong { font-size: var(--font-size-2xl); font-weight: 800; color: var(--color-primary); line-height: 1.2; }
    .tile span { font-size: var(--font-size-sm); font-weight: 600; }
    .tile.hot { border: 2px solid var(--color-warning); }
    .tile.hot strong { color: var(--color-warning); }
    .tile.warn strong { color: var(--color-danger); }
    .tile:hover { border-color: var(--color-primary); }
    .quick { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    @media (max-width: 1100px) { .tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 560px) { .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } .quick .btn { flex: 1 1 140px; min-height: 48px; } }
  `,
})
export class TodayTasks {
  private readonly prescriptions = inject(AdminPrescriptionService);
  private readonly orders = inject(AdminOrderService);
  private readonly isBrowser = injectIsBrowser();

  readonly inventory = input.required<Loadable<InventoryAnalyticsDto>>();
  /** bump to recount (the dashboard's refresh button) */
  readonly refreshKey = input(0);

  protected readonly counts = toSignal(
    toObservable(computed(() => this.refreshKey())).pipe(
      switchMap((): Observable<Counts | null> => {
        if (!this.isBrowser) return of(null);
        const count = (o: Observable<{ totalCount: number }>) => o.pipe(map((r) => r.totalCount), catchError(() => of(null)));
        return combineLatest({
          newRx: count(this.prescriptions.list({ pageIndex: 1, pageSize: 1, status: 'PendingReview' })),
          repliedRx: count(this.prescriptions.list({ pageIndex: 1, pageSize: 1, status: 'NeedsClarification', hasClarificationResponse: true })),
          pendingOrders: count(this.orders.list({ pageIndex: 1, pageSize: 1, orderStatus: 'Pending' })),
          processingOrders: count(this.orders.list({ pageIndex: 1, pageSize: 1, orderStatus: 'Processing' })),
        });
      }),
    ),
    { initialValue: null },
  );

  /** undefined while loading, null if the snapshot failed */
  protected readonly stock = computed(() => {
    const inv = this.inventory();
    if (inv.status === 'loading') return { low: undefined, expiry: undefined };
    if (inv.status !== 'ready') return { low: null, expiry: null };
    const d = inv.data;
    return { low: d.lowStockCount ?? d.lowStock?.length ?? null, expiry: (d.expiringBatches?.length ?? 0) + (d.expiredBatches?.length ?? 0) };
  });

  protected show(n: number | null | undefined): string {
    return n === undefined ? '…' : n === null ? '—' : String(n);
  }
}
