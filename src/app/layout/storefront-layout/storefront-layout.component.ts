import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from '../footer/footer.component';
import { Header } from '../header/header.component';
import { RxAlertBanner } from '../rx-alert-banner/rx-alert-banner.component';
import { TabBar } from '../tab-bar/tab-bar.component';

/**
 * Layout of the public store: header + page + footer.
 * The admin area uses its own layout (features/admin/admin-layout), so the
 * layouts are chosen by the ROUTES, not by if/else checks on the URL.
 */
@Component({
  selector: 'app-storefront-layout',
  imports: [RouterOutlet, Header, Footer, RxAlertBanner, TabBar],
  template: `
    <app-header />
    <app-rx-alert-banner />
    <main class="main">
      <router-outlet />
    </main>
    <app-footer />
    <app-tab-bar />
  `,
  styles: `
    /* Keep the footer at the bottom on short pages */
    :host { display: flex; flex-direction: column; min-height: 100vh; }
    .main { flex: 1; }
  `,
})
export class StorefrontLayout {}