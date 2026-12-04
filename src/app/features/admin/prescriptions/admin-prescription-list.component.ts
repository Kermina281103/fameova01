import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, switchMap } from 'rxjs';

import { BACKEND_FEATURES } from '../../../core/config/backend-features';
import { TranslationKey } from '../../../core/i18n/translations';
import { LanguageService } from '../../../core/i18n/language.service';
import { FULFILLMENT_LABELS, FulfillmentStage, fulfillmentStage } from '../../../core/models/prescription-fulfillment';
import { PRESCRIPTION_STATUS_KEYS } from '../../../core/models/prescription-labels';
import { PRESCRIPTION_STATUSES, PrescriptionListItemDto, PrescriptionSort, PrescriptionStatus } from '../../../core/models/prescription.model';
import { validDate } from '../../../core/utils/calendar';
import { LOADING, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { LocalDatePipe } from '../../../shared/pipes/local-date.pipe';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Pagination } from '../../../shared/ui/pagination/pagination.component';
import { Price } from '../../../shared/ui/price/price.component';
import { RxDocument } from '../../../shared/ui/rx-document/rx-document.component';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge.component';
import { AdminPrescriptionService } from '../data/admin-prescription.service';
import { AdminRxAlertsService } from '../data/admin-rx-alerts.service';

const PAGE_SIZE = 12;

/** Quick filters for the counter: each is an existing status (+ replied) filter of getAll */
interface QueueChip {
  key: TranslationKey;
  status: PrescriptionStatus | null;
  replied: boolean;
}
const CHIPS: QueueChip[] = [
  { key: 'rxq.new', status: 'PendingReview', replied: false },
  { key: 'rxq.replied', status: 'NeedsClarification', replied: true },
  { key: 'rxq.waiting', status: 'AwaitingCustomerApproval', replied: false },
  { key: 'rxq.toComplete', status: 'ApprovedByCustomer', replied: false },
  { key: 'rxq.all', status: null, replied: false },
];

const NEXT: Record<FulfillmentStage, TranslationKey> = {
  received: 'ful.startReview',
  review: 'rxq.next.review',
  selected: 'rxq.next.selected',
  awaiting: 'rxq.next.awaiting',
  confirmed: 'ful.completeSale',
  preparing: 'ful.completeSale',
  completed: 'ful.completed',
  rejected: 'ful.rejected',
  cancelled: 'ful.cancelled',
};
const SORTS: PrescriptionSort[] = ['createdondesc', 'createdon', 'totalpricedesc', 'status'];

/** /admin/prescriptions?status=&search=&replied=yes&sort=&page= */
@Component({
  selector: 'app-admin-prescription-list',
  imports: [RouterLink, TranslatePipe, LocalDatePipe, Pagination, Price, RxDocument, StateMessage, StatusBadge],
  templateUrl: './admin-prescription-list.component.html',
  styleUrls: ['../admin-ui.css', './rx-queue.css'],
})
export class AdminPrescriptionList {
  private readonly service = inject(AdminPrescriptionService);
  private readonly router = inject(Router);
  /** unread customer messages per prescription (row badge) */
  protected readonly rxAlerts = inject(AdminRxAlertsService);
  private readonly isBrowser = injectIsBrowser();
  private readonly language = inject(LanguageService);

  protected readonly chips = CHIPS;
  protected readonly nextKeys = NEXT;
  protected readonly fulfillmentLabels = FULFILLMENT_LABELS;

  readonly status = input<string>();
  readonly search = input<string>();
  readonly replied = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly statuses = PRESCRIPTION_STATUSES;
  protected readonly statusKeys = PRESCRIPTION_STATUS_KEYS;
  protected readonly validDate = validDate;
  /** P1: until fixed, an empty list means "the backend filter is broken", not "no prescriptions" */
  protected readonly listFixed = BACKEND_FEATURES.prescriptionAdminList;

  protected readonly pageIndex = computed(() => Math.max(1, Number(this.page()) || 1));
  protected readonly statusValue = computed(() => {
    const s = this.status() as PrescriptionStatus | undefined;
    return s && PRESCRIPTION_STATUSES.includes(s) ? s : null;
  });
  protected readonly sortValue = computed<PrescriptionSort>(() => {
    const s = (this.sort() ?? '') as PrescriptionSort;
    return SORTS.includes(s) ? s : 'createdondesc';
  });
  protected readonly repliedValue = computed(() => (this.replied() === 'yes' ? true : null));

  private readonly reload = signal(0);

  protected readonly result = toSignal(
    this.isBrowser
      ? toObservable(
          computed(() => ({
            page: this.pageIndex(),
            status: this.statusValue(),
            search: this.search() ?? '',
            replied: this.repliedValue(),
            sort: this.sortValue(),
            r: this.reload(),
          })),
        ).pipe(
          switchMap((q) =>
            toLoadable(
              this.service.list({
                pageIndex: q.page,
                pageSize: PAGE_SIZE,
                status: q.status,
                search: q.search,
                sort: q.sort,
                hasClarificationResponse: q.replied,
              }),
            ),
          ),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  protected readonly skeletons = [1, 2, 3, 4, 5];

  protected isChip(c: QueueChip): boolean {
    return this.statusValue() === c.status && (this.repliedValue() === true) === c.replied;
  }

  protected useChip(c: QueueChip): void {
    this.navigate({ status: c.status, replied: c.replied ? 'yes' : null, page: null });
  }

  /** The list has no order status: an approved prescription shows as "to complete" until opened */
  protected stageOf(p: PrescriptionListItemDto): FulfillmentStage {
    return fulfillmentStage({ status: p.status, reviewStartedAtUtc: p.reviewStartedAtUtc, itemCount: p.totalPrice ? 1 : 0 });
  }

  /** "25 min" / "3 h" / "2 d" since it was sent (waiting time at the counter) */
  protected ago(iso: string): string {
    const t = Date.parse(iso);
    if (Number.isNaN(t)) return '';
    const min = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (min < 60) return this.language.translate('rxq.min', { n: min });
    const h = Math.round(min / 60);
    if (h < 48) return this.language.translate('rxq.hour', { n: h });
    return this.language.translate('rxq.day', { n: Math.round(h / 24) });
  }

  protected setFilter(name: 'status' | 'replied' | 'sort', value: string): void {
    this.navigate({ [name]: value || null, page: null });
  }

  protected applySearch(value: string): void {
    this.navigate({ search: value.trim() || null, page: null });
  }

  protected goToPage(page: number): void {
    this.navigate({ page: page > 1 ? page : null });
  }

  /** Works even while the list endpoint is broken: getWithId is fine */
  protected openById(value: string): void {
    const id = Number(value);
    if (Number.isInteger(id) && id > 0) this.router.navigate(['/admin/prescriptions', id]);
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  private navigate(params: Record<string, string | number | null>): void {
    this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge' });
  }
}
