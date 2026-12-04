import { Component } from '@angular/core';

/** Grey placeholder with the same shape as <app-product-card> while data loads */
@Component({
  selector: 'app-product-card-skeleton',
  host: { 'aria-hidden': 'true' },
  template: `
    <div class="card">
      <div class="skeleton media"></div>
      <div class="body">
        <div class="skeleton line" style="width: 40%"></div>
        <div class="skeleton line" style="width: 90%"></div>
        <div class="skeleton line" style="width: 60%"></div>
      </div>
    </div>
  `,
  styles: `
    .card { overflow: hidden; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg); }
    .media { aspect-ratio: 1 / 1; border-radius: 0; }
    .body { display: grid; gap: var(--space-2); padding: var(--space-4); }
    .line { height: 14px; }
  `,
})
export class ProductCardSkeleton {}