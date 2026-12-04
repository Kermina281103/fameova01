import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, switchMap } from 'rxjs';

import { PRESCRIPTION_CUSTOMER_HINTS, PRESCRIPTION_STATUS_KEYS } from '../../core/models/prescription-labels';
import { PRESCRIPTION_STATUSES, PrescriptionStatus } from '../../core/models/prescription.model';
import { PrescriptionService } from '../../core/services/prescription.service';
import { RxAlertsService } from '../../core/services/rx-alerts.service';
import { isPdf } from '../../core/utils/api-url';
import { validDate } from '../../core/utils/calendar';
import { LOADING, toLoadable } from '../../core/utils/loadable';
import { injectIsBrowser } from '../../core/utils/platform';
import { LocalDatePipe } from '../../shared/pipes/local-date.pipe';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { Breadcrumb, BreadcrumbItem } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { Pagination } from '../../shared/ui/pagination/pagination.component';
import { Price } from '../../shared/ui/price/price.component';
import { StateMessage } from '../../shared/ui/state-message/state-message.component';
import { StatusBadge } from '../../shared/ui/status-badge/status-badge.component';

const PAGE_SIZE = 10;

/** /prescriptions?status=&page= — GET /api/PrescriptionOrder/my (newest first) */
@Component({
  selector: 'app-prescription-list',
  imports: [RouterLink, TranslatePipe, LocalDatePipe, Breadcrumb, Pagination, Price, StateMessage, StatusBadge],
  templateUrl: './prescription-list.component.html',
  styleUrls: ['./prescriptions.css'],
})
export class PrescriptionList {
  private readonly service = inject(PrescriptionService);
  private readonly router = inject(Router);
  private readonly isBrowser = injectIsBrowser();
  private readonly alerts = inject(RxAlertsService);

  readonly status = input<string>();
  readonly page = input<string>();

  protected readonly breadcrumb: BreadcrumbItem[] = [{ key: 'nav.home', url: '/' }, { key: 'rx.myTitle' }];
  protected readonly statuses = PRESCRIPTION_STATUSES;
  protected readonly hints = PRESCRIPTION_CUSTOMER_HINTS;
  protected readonly statusKeys = PRESCRIPTION_STATUS_KEYS;
  protected readonly validDate = validDate;
  protected readonly isPdf = isPdf;

  protected readonly pageIndex = computed(() => Math.max(1, Number(this.page()) || 1));
  protected readonly statusValue = computed(() => {
    const s = this.status() as PrescriptionStatus | undefined;
    return s && PRESCRIPTION_STATUSES.includes(s) ? s : null;
  });

  private readonly reload = signal(0);

  protected readonly result = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ page: this.pageIndex(), status: this.statusValue(), r: this.reload() }))).pipe(
          switchMap((q) => toLoadable(this.service.mine({ pageIndex: q.page, pageSize: PAGE_SIZE, status: q.status }))),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  /** unread pharmacist messages of a prescription (0 = none) */
  protected unreadFor(id: number): number {
    return this.alerts.pending().find((a) => a.id === id)?.count ?? 0;
  }

  protected setStatus(value: string): void {
    this.router.navigate([], { queryParams: { status: value || null, page: null }, queryParamsHandling: 'merge' });
  }

  protected goToPage(page: number): void {
    this.router.navigate([], { queryParams: { page: page > 1 ? page : null }, queryParamsHandling: 'merge' });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }
}
