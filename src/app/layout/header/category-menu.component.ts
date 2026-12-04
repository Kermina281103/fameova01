import { Component, ElementRef, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CategoryResponseDto } from '../../core/models/category.model';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

/** "Categories ▾" in the nav row: a panel of the active categories -> /products?categoryId= */
@Component({
  selector: 'app-category-menu',
  imports: [RouterLink, TranslatePipe],
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
  template: `
    <button type="button" class="trigger" [class.on]="open()" [attr.aria-expanded]="open()" aria-controls="cat-panel" (click)="open.set(!open())">
      {{ 'header.categories' | t }}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    @if (open()) {
      <div id="cat-panel" class="dropdown">
        <div class="grid">
          @for (c of categories(); track c.id) {
            <a class="cat" [routerLink]="['/products']" [queryParams]="{ categoryId: c.id }" (click)="open.set(false)">
              <span class="img">
                @if (c.imageUrl) {
                  <img [src]="c.imageUrl" alt="" loading="lazy" />
                }
              </span>
              <span>{{ c.name }}</span>
            </a>
          }
        </div>
        <a class="all" routerLink="/products" (click)="open.set(false)">{{ 'header.shopAll' | t }} <span class="flip-rtl" aria-hidden="true">→</span></a>
      </div>
    }
  `,
  styles: `
    :host { position: relative; display: block; }
    .trigger { display: inline-flex; align-items: center; gap: 6px; height: 44px; padding: 0 var(--space-3); border: 0; background: none; color: var(--color-text); font-weight: 600; font-size: var(--font-size-sm); cursor: pointer; }
    .trigger svg { transition: transform var(--transition); }
    .trigger.on svg { transform: rotate(180deg); }
    .trigger:hover, .trigger.on { color: var(--color-primary); }
    .dropdown { position: absolute; top: calc(100% + 6px); inset-inline-start: 0; z-index: 60; width: min(560px, 90vw); padding: var(--space-4); background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg); box-shadow: var(--shadow-md); animation: drop 160ms ease; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }
    .cat { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2); border-radius: var(--radius-sm); font-size: var(--font-size-sm); font-weight: 600; transition: background var(--transition); }
    .cat:hover { background: var(--color-primary-soft); color: var(--color-primary); }
    .img { width: 36px; height: 36px; flex: none; overflow: hidden; border-radius: 50%; background: var(--color-champagne); }
    .img img { width: 100%; height: 100%; object-fit: cover; }
    .all { display: inline-flex; gap: 6px; margin-top: var(--space-3); padding-top: var(--space-3); border-top: 1px solid var(--color-border); width: 100%; color: var(--color-primary); font-weight: 700; font-size: var(--font-size-sm); }
    @keyframes drop { from { opacity: 0; transform: translateY(-4px); } }
  `,
})
export class CategoryMenu {
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly categories = input.required<CategoryResponseDto[]>();
  protected readonly open = signal(false);

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
}
