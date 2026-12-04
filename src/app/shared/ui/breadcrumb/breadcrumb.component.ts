import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslationKey } from '../../../core/i18n/translations';
import { TranslatePipe } from '../../pipes/translate.pipe';

/** One step: either a translation key or a ready text (like a product name) */
export interface BreadcrumbItem {
  key?: TranslationKey;
  text?: string;
  /** no url = the current page (not a link) */
  url?: string;
}

@Component({
  selector: 'app-breadcrumb',
  imports: [RouterLink, TranslatePipe],
  template: `
    <nav [attr.aria-label]="'common.breadcrumb' | t">
      <ol>
        @for (item of items(); track $index; let last = $last) {
          <li>
            @if (item.url && !last) {
              <a [routerLink]="item.url">{{ item.key ? (item.key | t) : item.text }}</a>
              <span class="sep flip-rtl" aria-hidden="true">›</span>
            } @else {
              <span aria-current="page">{{ item.key ? (item.key | t) : item.text }}</span>
            }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: `
    ol {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
      margin: 0 0 var(--space-5);
      padding: 0;
      list-style: none;
      font-size: var(--font-size-sm);
      color: var(--color-muted);
    }
    li { display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
    a:hover { color: var(--color-primary); }
    [aria-current] {
      max-width: 280px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--color-text);
      font-weight: 600;
    }
  `,
})
export class Breadcrumb {
  readonly items = input.required<BreadcrumbItem[]>();
}