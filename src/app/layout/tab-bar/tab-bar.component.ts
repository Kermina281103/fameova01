import { Component, DOCUMENT, DestroyRef, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CartService } from '../../core/services/cart.service';
import { RxAlertsService } from '../../core/services/rx-alerts.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

/**
 * Storefront bottom navigation, phones only (<= 760px).
 * The prescription upload is the raised centre button, so it is one tap away from every page.
 * Badges come from the existing cart count and prescription alerts (no extra requests).
 */
@Component({
  selector: 'app-tab-bar',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  template: `
    <nav class="tabbar" [attr.aria-label]="'tabs.label' | t">
      <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 4l9 7v9H3z" /></svg>
        <span>{{ 'nav.home' | t }}</span>
      </a>
      <a routerLink="/products" routerLinkActive="active" ariaCurrentWhenActive="page">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></svg>
        <span>{{ 'tabs.shop' | t }}</span>
      </a>
      @if (auth.isAdmin()) {
        <a routerLink="/admin" class="rx">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" /></svg>
          <span>{{ 'nav.admin' | t }}</span>
        </a>
      } @else {
        <a routerLink="/prescriptions/new" routerLinkActive="active" class="rx" ariaCurrentWhenActive="page">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3l2-3h8l2 3h3v12H3z" /><circle cx="12" cy="13" r="4" /></svg>
          <span>{{ 'tabs.rx' | t }}</span>
        </a>
      }
      @if (auth.isCustomer()) {
        <a routerLink="/prescriptions" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page"
          [attr.aria-label]="alerts.count() ? ('tabs.myRxCount' | t: { n: alerts.count() }) : null">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /></svg>
          <span>{{ 'tabs.myRx' | t }}</span>
          @if (alerts.count()) {
            <b class="badge" aria-hidden="true">{{ alerts.count() }}</b>
          }
        </a>
      } @else {
        <a [routerLink]="auth.isLoggedIn() ? '/account' : '/login'" routerLinkActive="active" ariaCurrentWhenActive="page">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>
          <span>{{ (auth.isLoggedIn() ? 'nav.account' : 'nav.login') | t }}</span>
        </a>
      }
      <a routerLink="/cart" routerLinkActive="active" ariaCurrentWhenActive="page" [attr.aria-label]="'nav.cartCount' | t: { n: cart.count() }">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l3 12h11l2-8H6" /></svg>
        <span>{{ 'nav.cart' | t }}</span>
        @if (cart.count() > 0) {
          <b class="badge" aria-hidden="true">{{ cart.count() > 99 ? '99+' : cart.count() }}</b>
        }
      </a>
    </nav>
  `,
  styleUrl: './tab-bar.component.css',
})
export class TabBar {
  protected readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  protected readonly alerts = inject(RxAlertsService);

  constructor() {
    // the page reserves room for the bar (styles.css: body.has-tabbar)
    const body = inject(DOCUMENT).body;
    body.classList.add('has-tabbar');
    inject(DestroyRef).onDestroy(() => body.classList.remove('has-tabbar'));
  }
}
