import { DOCUMENT, Component, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { catchError, filter, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { CartService } from '../../core/services/cart.service';
import { CategoryService } from '../../core/services/category.service';
import { injectIsBrowser } from '../../core/utils/platform';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { AccountMenu } from './account-menu.component';
import { RxBell } from './rx-bell.component';
import { CategoryMenu } from './category-menu.component';
import { HeaderSearch } from './header-search.component';

/**
 * Storefront header
 *  - bar: logo · search · prescription upload · language · account · cart
 *  - nav row (desktop): home · shop all · categories ▾ · prescriptions · my orders · admin
 *  - mobile (< 900px): compact bar + a drawer that slides in from the reading side
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, TranslatePipe, AccountMenu, CategoryMenu, HeaderSearch, RxBell],
  host: { '(window:scroll)': 'onScroll()', '(document:keydown.escape)': 'closeMenu()' },
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css', './header-actions.css', './header-nav.css', './header-drawer.css', './header-drawer-nav.css'],
})
export class Header {
  protected readonly language = inject(LanguageService);
  protected readonly cart = inject(CartService);
  protected readonly auth = inject(AuthService);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = injectIsBrowser();

  /** mobile drawer open / closed */
  protected readonly menuOpen = signal(false);
  /** adds a soft shadow once the page scrolls */
  protected readonly scrolled = signal(false);

  /** Active categories for the menu (browser only; a failure just hides the menu) */
  protected readonly categories = toSignal(
    this.isBrowser ? inject(CategoryService).getActiveCategories().pipe(catchError(() => of([]))) : of([]),
    { initialValue: [] },
  );

  constructor() {
    // any navigation closes the drawer
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeMenu());

    // no page scrolling behind the open drawer
    effect(() => {
      const open = this.menuOpen();
      if (this.isBrowser) this.document.body.style.overflow = open ? 'hidden' : '';
    });
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected logout(): void {
    this.closeMenu();
    this.auth.logout();
  }

  protected onScroll(): void {
    this.scrolled.set(this.document.defaultView ? this.document.defaultView.scrollY > 8 : false);
  }
}
