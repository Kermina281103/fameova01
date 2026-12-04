import { Component, ElementRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RxAlertsService } from '../../core/services/rx-alerts.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

/**
 * Customer notification bell: questions from the pharmacist that wait for an answer.
 * Only rendered for customers (header.component.html).
 */
@Component({
  selector: 'app-rx-bell',
  imports: [RouterLink, TranslatePipe],
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
  template: `
    <button
      type="button"
      class="bell"
      [class.ringing]="alerts.count() > 0"
      [attr.aria-expanded]="open()"
      aria-controls="rx-bell-panel"
      [attr.aria-label]="(alerts.count() ? 'rxAlert.bellCount' : 'rxAlert.bell') | t: { n: alerts.count() }"
      (click)="toggle()"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
      @if (alerts.count() > 0) {
        <span class="dot" aria-hidden="true">{{ alerts.count() > 9 ? '9+' : alerts.count() }}</span>
      }
    </button>

    @if (open()) {
      <div id="rx-bell-panel" class="dropdown" role="dialog" [attr.aria-label]="'rxAlert.bell' | t">
        <strong class="title">{{ 'rxAlert.panelTitle' | t }}</strong>
        @for (p of alerts.pending(); track p.id) {
          <a class="item" [routerLink]="['/prescriptions', p.id]" (click)="open.set(false)">
            <span class="icon" [class.msg]="p.kind === 'message'" aria-hidden="true">{{ p.kind === 'question' ? '?' : p.count }}</span>
            <span>
              <strong>{{ (p.kind === 'question' ? 'rxAlert.itemTitle' : 'rxAlert.itemMessage') | t: { id: p.id, n: p.count } }}</strong>
              @if (p.event) {
                <small>{{ p.event | t }}</small>
              }
              <small>{{ (p.kind === 'question' ? 'rxAlert.itemHint' : 'rxAlert.itemMessageHint') | t }}</small>
            </span>
          </a>
        } @empty {
          <p class="empty">{{ 'rxAlert.none' | t }}</p>
        }
        <a class="all" routerLink="/prescriptions" (click)="open.set(false)">{{ 'rx.myTitle' | t }} ›</a>
      </div>
    }
  `,
  styles: `
    :host { position: relative; display: block; }
    .bell { position: relative; display: grid; place-items: center; width: 46px; height: 46px; border: 0; border-radius: 50%; background: none; color: var(--color-text); cursor: pointer; transition: background var(--transition), color var(--transition); }
    .bell:hover, .bell[aria-expanded='true'] { background: var(--color-primary-soft); color: var(--color-primary); }
    .bell.ringing { color: var(--color-warning); }
    .bell.ringing svg { animation: ring 2.4s ease-in-out infinite; transform-origin: 50% 10%; }
    .dot { position: absolute; top: 4px; inset-inline-end: 2px; display: grid; place-items: center; min-width: 20px; height: 20px; padding: 0 5px; border: 2px solid var(--color-bg); border-radius: var(--radius-full); background: var(--color-danger); color: #fff; font-size: 10px; font-weight: 700; }
    .dropdown { position: absolute; top: calc(100% + 8px); inset-inline-end: 0; z-index: 60; display: grid; gap: 2px; width: min(320px, 90vw); padding: var(--space-2); background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-md); }
    .title { padding: var(--space-2) var(--space-3); font-size: var(--font-size-sm); }
    .item { display: grid; grid-template-columns: 32px 1fr; gap: var(--space-2); align-items: center; padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm); background: var(--color-warning-soft); }
    .item:hover { outline: 2px solid var(--color-warning); }
    .item small { display: block; color: var(--color-muted); font-size: 12px; }
    .icon.msg { background: var(--color-primary); }
    .icon { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: var(--color-warning); color: #fff; font-weight: 700; }
    .empty { padding: var(--space-2) var(--space-3); color: var(--color-muted); font-size: var(--font-size-sm); }
    .all { padding: var(--space-2) var(--space-3); color: var(--color-primary); font-size: var(--font-size-sm); font-weight: 600; }
    @keyframes ring { 0%, 80%, 100% { transform: rotate(0); } 85% { transform: rotate(14deg); } 92% { transform: rotate(-10deg); } }
    @media (prefers-reduced-motion: reduce) { .bell.ringing svg { animation: none; } }
  `,
})
export class RxBell {
  private readonly host = inject(ElementRef<HTMLElement>);
  protected readonly alerts = inject(RxAlertsService);
  protected readonly open = signal(false);

  protected toggle(): void {
    this.open.update((v) => !v);
    if (this.open()) this.alerts.refresh();
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
}
