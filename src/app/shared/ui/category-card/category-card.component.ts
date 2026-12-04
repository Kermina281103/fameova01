import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CategoryResponseDto } from '../../../core/models/category.model';

/** A category tile that opens /products?categoryId=ID */
@Component({
  selector: 'app-category-card',
  imports: [RouterLink],
  template: `
    <a class="tile" routerLink="/products" [queryParams]="{ categoryId: category().id }">
      <span class="image">
        @if (category().imageUrl) {
          <img [src]="category().imageUrl" [alt]="''" loading="lazy" />
        } @else {
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" /><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" /></svg>
        }
      </span>
      <span class="name">{{ category().name }}</span>
    </a>
  `,
  styles: `
    .tile {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-3);
      height: 100%;
      padding: var(--space-5) var(--space-3);
      text-align: center;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      transition: border-color var(--transition), transform var(--transition);
    }
    .tile:hover { border-color: var(--color-brand); transform: translateY(-2px); }
    .image {
      display: grid;
      place-items: center;
      width: 72px;
      height: 72px;
      overflow: hidden;
      border-radius: 50%;
      background: var(--color-primary-soft);
      color: var(--color-primary);
    }
    img { width: 100%; height: 100%; object-fit: cover; }
    .name { font-size: var(--font-size-sm); font-weight: 600; line-height: 1.4; }
  `,
})
export class CategoryCard {
  readonly category = input.required<CategoryResponseDto>();
}