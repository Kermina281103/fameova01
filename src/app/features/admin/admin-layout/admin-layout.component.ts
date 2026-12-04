import { Component, DOCUMENT, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { AdminRxAlertsService } from '../data/admin-rx-alerts.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslationKey } from '../../../core/i18n/translations';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Logo } from '../../../shared/ui/logo/logo';

interface MenuItem {
  url: string;
  key: TranslationKey;
  exact: boolean;
}

/**
 * The admin area has its OWN layout (no storefront header/footer):
 * a side menu + the current admin page in <router-outlet />.
 */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe, Logo],
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.css', './admin-tabs.css'],
})
export class AdminLayout {
  protected readonly auth = inject(AuthService);
  protected readonly language = inject(LanguageService);
  /** unread customer messages -> badge on "Prescriptions" */
  protected readonly rxAlerts = inject(AdminRxAlertsService);

  protected readonly menu: MenuItem[] = [
    { url: '/admin', key: 'admin.dashboard', exact: true },
    { url: '/admin/categories', key: 'admin.categories', exact: false },
    { url: '/admin/products', key: 'admin.products', exact: false },
    { url: '/admin/medicines', key: 'admin.medicines', exact: false },
    { url: '/admin/orders', key: 'admin.orders', exact: false },
    { url: '/admin/prescriptions', key: 'admin.prescriptions', exact: false },
  ];

  /** Mobile: the menu is collapsed under a button */
  protected readonly menuOpen = signal(false);

  /** Phones: bottom tabs for the daily work (same routes as the side menu) */
  protected readonly tabs: (MenuItem & { icon: string })[] = [
    { url: '/admin', key: 'tabs.today', exact: true, icon: 'M3 11 12 4l9 7v9H3z' },
    { url: '/admin/prescriptions', key: 'tabs.rxShort', exact: false, icon: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6' },
    { url: '/admin/orders', key: 'admin.orders', exact: false, icon: 'M6 2h12l2 5H4zM4 7v13h16V7' },
    { url: '/admin/medicines', key: 'tabs.stock', exact: false, icon: 'm10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7ZM8.5 8.5l7 7' },
  ];

  private readonly document = inject(DOCUMENT);

  constructor() {
    const body = this.document.body;
    body.classList.add('has-tabbar');
    inject(DestroyRef).onDestroy(() => body.classList.remove('has-tabbar'));
  }

  protected openMore(): void {
    this.menuOpen.update((v) => !v);
    if (this.menuOpen()) this.document.defaultView?.scrollTo({ top: 0, behavior: 'smooth' });
  }
}