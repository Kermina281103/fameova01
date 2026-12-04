import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

/** Signed in: avatar + menu (account, orders, prescriptions, admin, sign out). Guest: "Sign in". */
@Component({
  selector: 'app-account-menu',
  imports: [RouterLink, TranslatePipe],
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
  template: `
    @if (auth.isLoggedIn()) {
      <button type="button" class="who" [attr.aria-expanded]="open()" aria-controls="account-panel" [attr.aria-label]="'nav.account' | t" (click)="open.set(!open())">
        <span class="avatar" aria-hidden="true">{{ initials() }}</span>
        <span class="name">
          <small>{{ 'header.hello' | t }}</small>
          <strong>{{ firstName() }}</strong>
        </span>
      </button>
      @if (open()) {
        <div id="account-panel" class="dropdown">
          <a routerLink="/account" (click)="open.set(false)">{{ 'nav.account' | t }}</a>
          @if (auth.isCustomer()) {
            <a routerLink="/orders" (click)="open.set(false)">{{ 'nav.orders' | t }}</a>
            <a routerLink="/prescriptions" (click)="open.set(false)">{{ 'rx.myTitle' | t }}</a>
          }
          @if (auth.isAdmin()) {
            <a routerLink="/admin" (click)="open.set(false)">{{ 'nav.admin' | t }}</a>
          }
          <hr />
          <button type="button" class="out" (click)="open.set(false); auth.logout()">{{ 'auth.logout' | t }}</button>
        </div>
      }
    } @else if (auth.status() === 'anonymous') {
      <a routerLink="/login" class="who" [attr.aria-label]="'nav.login' | t">
        <span class="avatar ghost" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
        </span>
        <span class="name">
          <small>{{ 'header.welcome' | t }}</small>
          <strong>{{ 'nav.login' | t }}</strong>
        </span>
      </a>
    }
  `,
  styles: `
    :host { position: relative; display: block; }
    .who { display: flex; align-items: center; gap: var(--space-2); height: 46px; padding: 0 var(--space-2); border: 0; border-radius: var(--radius-full); background: none; cursor: pointer; text-align: start; transition: background var(--transition); }
    .who:hover { background: var(--color-surface-alt); }
    .avatar { display: grid; place-items: center; width: 36px; height: 36px; flex: none; border-radius: 50%; background: linear-gradient(135deg, var(--color-brand), var(--color-primary)); color: #fff; font-size: var(--font-size-xs); font-weight: 700; letter-spacing: 0.5px; }
    .avatar.ghost { background: var(--color-primary-soft); color: var(--color-primary); }
    .name { display: grid; line-height: 1.2; max-width: 120px; }
    .name small { color: var(--color-muted); font-size: 11px; }
    .name strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--font-size-sm); }
    .dropdown { position: absolute; top: calc(100% + 8px); inset-inline-end: 0; z-index: 60; display: grid; min-width: 210px; padding: var(--space-2); background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-md); animation: drop 160ms ease; }
    .dropdown a, .out { padding: 10px var(--space-3); border: 0; border-radius: var(--radius-sm); background: none; font-size: var(--font-size-sm); font-weight: 600; text-align: start; cursor: pointer; }
    .dropdown a:hover, .out:hover { background: var(--color-primary-soft); color: var(--color-primary); }
    .out { color: var(--color-danger); }
    hr { width: 100%; margin: 4px 0; border: 0; border-top: 1px solid var(--color-border); }
    @media (max-width: 1100px) { .name { display: none; } }
    @keyframes drop { from { opacity: 0; transform: translateY(-4px); } }
  `,
})
export class AccountMenu {
  private readonly host = inject(ElementRef<HTMLElement>);
  protected readonly auth = inject(AuthService);
  protected readonly open = signal(false);

  protected readonly firstName = computed(() => (this.auth.user()?.fullName ?? '').trim().split(/\s+/)[0] ?? '');
  protected readonly initials = computed(() =>
    (this.auth.user()?.fullName ?? '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join(''),
  );

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
}
