import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { catchError, filter, forkJoin, of } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { PrescriptionMessagesService } from './prescription-messages.service';
import { injectIsBrowser } from '../utils/platform';
import { PrescriptionService } from './prescription.service';
import { ToastService } from './toast.service';
import { TranslationKey } from '../i18n/translations';
import { workflowKey } from '../models/prescription-fulfillment';

/**
 * One thing waiting for the customer on a prescription:
 * - question: the pharmacist asked for a clarification that isn't answered yet
 * - message: new pharmacist messages not read yet (count)
 */
export interface RxAlert {
  id: number;
  kind: 'question' | 'message';
  /** unread pharmacist messages (0 for a question already read) */
  count: number;
  /** the latest unread message is a workflow update (medicines sent, preparing, sale completed, rejected) */
  event?: TranslationKey | null;
}

/** Don't ask the server more often than this when the user just moves between pages */
const MIN_GAP_MS = 30_000;
/** While a tab stays open, look again every 2 minutes (only when the tab is visible) */
const POLL_MS = 120_000;

/**
 * "The pharmacist has a question for you" — the customer's prescription notifications.
 *
 * Two real sources, merged per prescription (one entry each, no duplicates):
 * - GET /api/PrescriptionOrder/my?status=NeedsClarification -> questions not answered yet
 * - GET /api/PrescriptionOrder/messages/unread              -> pharmacist messages not read yet
 * Reading the conversation marks messages read in the backend, so the alert disappears everywhere.
 *
 * Refreshed: at sign-in, on navigation (at most every 30 s), when the tab becomes visible,
 * and every 2 minutes while the tab is visible. Browser only (nothing runs during SSR).
 */
@Injectable({ providedIn: 'root' })
export class RxAlertsService {
  private readonly auth = inject(AuthService);
  private readonly prescriptions = inject(PrescriptionService);
  private readonly messages = inject(PrescriptionMessagesService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly isBrowser = injectIsBrowser();

  /** Questions waiting for the customer's answer, newest first */
  readonly pending = signal<RxAlert[]>([]);
  readonly count = computed(() => this.pending().length);

  /** Banner closed by the customer for these ids (this tab only) */
  private readonly dismissed = signal<ReadonlySet<number>>(new Set());
  readonly visibleInBanner = computed(() => this.pending().filter((p) => !this.dismissed().has(p.id)));

  private lastFetch = 0;
  /** id -> unread count (+1 for an open question) at the previous check; null before the first one */
  private known: Map<number, number> | null = null;
  private inFlight = false;

  constructor() {
    if (!this.isBrowser) return;

    // sign-in / sign-out
    effect(() => {
      const customer = this.auth.isCustomer();
      untracked(() => (customer ? this.refresh(true) : this.clear()));
    });

    const navigation = this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => this.refresh());

    const onVisible = () => document.visibilityState === 'visible' && this.refresh();
    document.addEventListener('visibilitychange', onVisible);
    const poll = setInterval(() => document.visibilityState === 'visible' && this.refresh(true), POLL_MS);

    inject(DestroyRef).onDestroy(() => {
      navigation.unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(poll);
    });
  }

  refresh(force = false): void {
    if (!this.isBrowser || !this.auth.isCustomer() || this.inFlight) return;
    if (!force && Date.now() - this.lastFetch < MIN_GAP_MS) return;
    this.lastFetch = Date.now();
    this.inFlight = true;

    forkJoin([
      this.prescriptions.mine({ pageIndex: 1, pageSize: 20, status: 'NeedsClarification', sort: 'createdondesc' }),
      // older backend without the conversation API: questions still work
      this.messages.unread().pipe(catchError(() => of({ total: 0, items: [] }))),
    ]).subscribe({
      next: ([page, unread]) => {
        this.inFlight = false;
        const byId = new Map<number, RxAlert>();
        for (const p of page.items) {
          if (p.status === 'NeedsClarification' && !p.clarificationRespondedAt) byId.set(p.id, { id: p.id, kind: 'question', count: 0 });
        }
        for (const u of unread.items) {
          const q = byId.get(u.prescriptionOrderId);
          if (q) q.count = u.count;
          else {
            const event = u.lastKind === 'StatusUpdate' ? workflowKey(u.lastBody) : null;
            byId.set(u.prescriptionOrderId, { id: u.prescriptionOrderId, kind: u.isClarification ? 'question' : 'message', count: u.count, ...(event ? { event } : {}) });
          }
        }
        const list = [...byId.values()];
        this.announceNew(list);
        this.pending.set(list);
      },
      // A failed check must never disturb the page: keep what we had, try again later
      error: () => (this.inFlight = false),
    });
  }

  /** Called right after the customer answered, so the badge disappears without waiting */
  markAnswered(id: number): void {
    this.pending.update((list) => list.filter((p) => p.id !== id));
    this.known?.delete(id);
  }

  dismiss(id: number): void {
    this.dismissed.update((set) => new Set([...set, id]));
  }

  private clear(): void {
    this.pending.set([]);
    this.dismissed.set(new Set());
    this.known = null;
    this.lastFetch = 0;
  }

  /** Something that arrived while the customer is browsing: also a toast with a link (once) */
  private announceNew(list: RxAlert[]): void {
    const weight = (a: RxAlert) => a.count + (a.kind === 'question' ? 1 : 0);
    const firstCheck = this.known === null;
    const fresh = firstCheck ? [] : list.filter((a) => weight(a) > (this.known!.get(a.id) ?? 0));
    this.known = new Map(list.map((a) => [a.id, weight(a)]));
    if (!fresh.length) return;
    // the banner and the bell already show it; the toast catches the eye at the moment it arrives
    const a = fresh[0];
    this.toast.show(
      {
        type: 'info',
        key: a.kind === 'question' ? 'rxAlert.toast' : (a.event ?? 'rxAlert.messageToast'),
        params: { id: a.id },
        link: { key: a.event ? 'rxAlert.openRx' : 'rxAlert.replyNow', url: `/prescriptions/${a.id}` },
      },
      10_000,
    );
  }
}
