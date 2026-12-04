import { Component, computed, input, output } from '@angular/core';
import { TranslatePipe } from '../../pipes/translate.pipe';

@Component({
  selector: 'app-pagination',
  imports: [TranslatePipe],
  template: `
    @if (totalPages() > 1) {
      <nav class="pagination" [attr.aria-label]="'pagination.label' | t">
        <button type="button" class="page-btn" (click)="pageChange.emit(page() - 1)" [disabled]="page() <= 1">
          <span class="flip-rtl" aria-hidden="true">‹</span>
          {{ 'pagination.prev' | t }}
        </button>

        @for (p of pages(); track $index) {
          @if (p === null) {
            <span class="dots" aria-hidden="true">…</span>
          } @else {
            <button
              type="button"
              class="page-btn"
              [class.active]="p === page()"
              [attr.aria-current]="p === page() ? 'page' : null"
              [attr.aria-label]="'pagination.page' | t: { n: p }"
              (click)="pageChange.emit(p)">{{ p }}</button>
          }
        }

        <button type="button" class="page-btn" (click)="pageChange.emit(page() + 1)" [disabled]="page() >= totalPages()">
          {{ 'pagination.next' | t }}
          <span class="flip-rtl" aria-hidden="true">›</span>
        </button>
      </nav>
    }
  `,
  styles: `
    .pagination {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      align-items: center;
      gap: 6px;
      margin-top: var(--space-7);
    }
    .page-btn {
      min-width: 42px;
      height: 42px;
      padding: 0 var(--space-3);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      font-weight: 600;
      cursor: pointer;
      transition: border-color var(--transition), color var(--transition), background var(--transition);
    }
    .page-btn:hover:not(:disabled):not(.active) { border-color: var(--color-brand); color: var(--color-primary); }
    .page-btn.active { background: var(--color-primary); border-color: var(--color-primary); color: #fff; }
    .page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .dots { padding: 0 4px; color: var(--color-muted); }
  `,
})
export class Pagination {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  /** output() = an event the parent listens to with (pageChange)="..." */
  readonly pageChange = output<number>();

  /** [1, null, 4, 5, 6, null, 20]   (null = "…") */
  protected readonly pages = computed<(number | null)[]>(() => {
    const total = this.totalPages();
    const current = this.page();
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const result: (number | null)[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    if (start > 2) result.push(null);
    for (let p = start; p <= end; p++) result.push(p);
    if (end < total - 1) result.push(null);
    result.push(total);
    return result;
  });
}