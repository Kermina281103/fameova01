import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';

import { RxAlertsService } from '../../core/services/rx-alerts.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

/**
 * Banner under the header on every store page while the pharmacist waits for an answer.
 * Hidden on the page of that prescription (the question is shown there in full).
 */
@Component({
  selector: 'app-rx-alert-banner',
  imports: [RouterLink, TranslatePipe],
  template: `
    @if (current(); as p) {
      <div class="banner" role="status">
        <div class="container inner">
          <span class="icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M12 7v3M12 13h.01" /></svg>
          </span>
          <p>
            <strong>{{ (p.kind === 'question' ? 'rxAlert.bannerTitle' : 'rxAlert.bannerMessageTitle') | t }}</strong>
            <span>
              {{ (p.kind === 'question' ? 'rxAlert.bannerText' : 'rxAlert.bannerMessageText') | t: { id: p.id, n: p.count } }}
              @if (p.event) {
                · {{ p.event | t }}
              }
              @if (others() > 0) {
                {{ 'rxAlert.bannerMore' | t: { n: others() } }}
              }
            </span>
          </p>
          <a class="btn btn-primary btn-sm" [routerLink]="['/prescriptions', p.id]" fragment="conversation">{{ (p.kind === 'question' ? 'rxAlert.replyNow' : 'rxAlert.readNow') | t }}</a>
          <button type="button" class="close" [attr.aria-label]="'common.close' | t" (click)="alerts.dismiss(p.id)">×</button>
        </div>
      </div>
    }
  `,
  styles: `
    .banner { background: var(--color-warning-soft); border-bottom: 1px solid color-mix(in srgb, var(--color-warning) 30%, transparent); color: var(--color-text); animation: slide 220ms ease; }
    .inner { display: flex; align-items: center; gap: var(--space-3); padding-block: var(--space-3); }
    .icon { display: grid; place-items: center; width: 38px; height: 38px; flex: none; border-radius: 50%; background: var(--color-warning); color: #fff; }
    p { flex: 1; display: grid; gap: 2px; margin: 0; font-size: var(--font-size-sm); }
    p strong { color: var(--color-warning); }
    .btn { flex: none; }
    .close { flex: none; width: 32px; height: 32px; border: 0; border-radius: 50%; background: none; color: var(--color-muted); font-size: 22px; line-height: 1; cursor: pointer; }
    .close:hover { background: rgba(0, 0, 0, 0.06); }
    @media (max-width: 560px) { .inner { flex-wrap: wrap; } p { flex-basis: calc(100% - 90px); } }
    @keyframes slide { from { opacity: 0; transform: translateY(-6px); } }
  `,
})
export class RxAlertBanner {
  protected readonly alerts = inject(RxAlertsService);
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  /** Not on /prescriptions/:id of that same prescription */
  private readonly shown = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    return this.alerts.visibleInBanner().filter((p) => path !== `/prescriptions/${p.id}`);
  });

  protected readonly current = computed(() => this.shown()[0] ?? null);
  protected readonly others = computed(() => this.shown().length - 1);
}
