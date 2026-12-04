import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { UnreadMessagesItemDto } from '../../../core/models/prescription-message.model';
import { PrescriptionMessagesService } from '../../../core/services/prescription-messages.service';
import { ToastService } from '../../../core/services/toast.service';
import { injectIsBrowser } from '../../../core/utils/platform';
import { workflowKey } from '../../../core/models/prescription-fulfillment';

const MIN_GAP_MS = 20_000;
const POLL_MS = 60_000;

/**
 * Pharmacist notifications: customer messages / answers not read yet
 * (GET /api/PrescriptionOrder/messages/unread with the Admin token).
 * Used by the admin menu badge, the prescriptions list, and a toast when something new arrives.
 * Opening a conversation marks it read (backend), then refresh() clears the badge.
 */
@Injectable({ providedIn: 'root' })
export class AdminRxAlertsService {
  private readonly auth = inject(AuthService);
  private readonly api = inject(PrescriptionMessagesService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly isBrowser = injectIsBrowser();

  readonly items = signal<UnreadMessagesItemDto[]>([]);
  /** Prescriptions with unread customer messages */
  readonly count = computed(() => this.items().length);
  readonly byId = computed(() => new Map(this.items().map((i) => [i.prescriptionOrderId, i])));
  /** false when the backend has no conversation API (nothing to show, no errors) */
  readonly available = signal(true);

  private lastFetch = 0;
  private known: Map<number, number> | null = null;

  constructor() {
    if (!this.isBrowser) return;

    effect(() => {
      const admin = this.auth.isAdmin();
      untracked(() => {
        if (admin) this.refresh(true);
        else {
          this.items.set([]);
          this.known = null;
        }
      });
    });

    const nav = this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.refresh());
    const onVisible = () => document.visibilityState === 'visible' && this.refresh();
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(() => document.visibilityState === 'visible' && this.refresh(true), POLL_MS);
    inject(DestroyRef).onDestroy(() => {
      nav.unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(timer);
    });
  }

  refresh(force = false): void {
    if (!this.isBrowser || !this.auth.isAdmin() || !this.available()) return;
    if (!force && Date.now() - this.lastFetch < MIN_GAP_MS) return;
    this.lastFetch = Date.now();
    this.api.unread().subscribe({
      next: (summary) => {
        this.announce(summary.items);
        this.items.set(summary.items);
      },
      error: (err: unknown) => {
        const status = (err as { status?: number })?.status;
        if (status === 404 || status === 405) this.available.set(false);
      },
    });
  }

  /** Toast once per new customer message (never for what was already there at sign-in) */
  private announce(items: UnreadMessagesItemDto[]): void {
    const first = this.known === null;
    const fresh = first ? [] : items.filter((i) => i.count > (this.known!.get(i.prescriptionOrderId) ?? 0));
    this.known = new Map(items.map((i) => [i.prescriptionOrderId, i.count]));
    if (!fresh.length) return;
    const i = fresh[0];
    this.toast.show(
      {
        type: 'info',
        key: i.isClarification
          ? 'adminAlert.answerToast'
          : ((i.lastKind === 'StatusUpdate' ? workflowKey(i.lastBody) : null) ?? 'adminAlert.messageToast'),
        params: { id: i.prescriptionOrderId },
        link: { key: 'adminAlert.open', url: `/admin/prescriptions/${i.prescriptionOrderId}` },
      },
      10_000,
    );
  }
}
