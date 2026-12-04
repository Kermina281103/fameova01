import { Component, Signal, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, Observable, map, of, switchMap } from 'rxjs';

import { TranslationKey } from '../../core/i18n/translations';
import { CategoryResponseDto } from '../../core/models/category.model';
import { ProductResponseDto, ProductSort } from '../../core/models/product.model';
import { CategoryService } from '../../core/services/category.service';
import { ProductService } from '../../core/services/product.service';
import { LOADING, Loadable, toLoadable } from '../../core/utils/loadable';
import { injectIsBrowser } from '../../core/utils/platform';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { CategoryCard } from '../../shared/ui/category-card/category-card.component';

import { ProductCardSkeleton } from '../../shared/ui/product-card-skeleton/product-card-skeleton.component';
import { StateMessage } from '../../shared/ui/state-message/state-message.component';
import { ProductCard } from '../../shared/ui/product-card/product-cart.component';
import { HomeHero } from './home-hero/home-hero.component';
import { HomeRxCard } from './home-rx-card.component';

interface Spotlight {
  category: CategoryResponseDto;
  products: ProductResponseDto[];
}

@Component({
  selector: 'app-home',
  imports: [RouterLink, TranslatePipe,HomeHero, CategoryCard, ProductCard, ProductCardSkeleton, StateMessage, HomeRxCard],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private readonly categoryService = inject(CategoryService);
  private readonly productService = inject(ProductService);
  private readonly isBrowser = injectIsBrowser();

  protected readonly skeletons = [1, 2, 3, 4];

 

  // Increase a counter to reload a section ("Try again" buttons)
  protected readonly reloadCategories = signal(0);
  protected readonly reloadFeatured = signal(0);
  protected readonly reloadBestPrices = signal(0);

  // ---------- Sections (each one: loading -> ready / error) ----------

  protected readonly categories = this.section(this.reloadCategories, () =>
    this.categoryService.getActiveCategories(),
  );

  protected readonly featured = this.section(this.reloadFeatured, () => this.products('', 8));

  protected readonly bestPrices = this.section(this.reloadBestPrices, () => this.products('price', 4));

  /** first category with its first 4 products (hidden if it fails or is empty) */
  protected readonly spotlight = this.section(this.reloadCategories, () =>
    this.categoryService.getActiveCategories().pipe(
      switchMap((categories): Observable<Spotlight | null> => {
        const category = categories[0];
        if (!category) return of(null);
        return this.productService
          .getProducts({ pageIndex: 1, pageSize: 4, categoryId: category.id })
          .pipe(map((page) => (page.items.length ? { category, products: page.items } : null)));
      }),
    ),
  );

  
  // ---------- helpers ----------

  private products(sort: ProductSort, pageSize: number): Observable<ProductResponseDto[]> {
    return this.productService.getProducts({ pageIndex: 1, pageSize, sort }).pipe(map((page) => page.items));
  }

  /**
   * Turns "reload counter + API call" into a signal of Loadable<T>.
   * - On the server (SSR / prerender) it stays 'loading' -> skeletons are rendered.
   * - In the browser it calls the API, and again every time the counter changes.
   * switchMap cancels the previous request if a new reload starts.
   */
  private section<T>(reload: Signal<number>, request: () => Observable<T>): Signal<Loadable<T>> {
    const state$ = this.isBrowser
      ? toObservable(reload).pipe(switchMap(() => toLoadable(request())))
      : NEVER;

    return toSignal(state$, { initialValue: LOADING });
  }
}