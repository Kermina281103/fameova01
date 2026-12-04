import { Component, computed, input } from '@angular/core';
import { isPdf } from '../../../core/utils/api-url';
import { TranslatePipe } from '../../pipes/translate.pipe';

/**
 * Shows an uploaded prescription: the picture (click = open full size in a new tab),
 * or a PDF card with an "Open" link.
 *   <app-rx-document [url]="p.prescriptionImageUrl" />
 */
@Component({
  selector: 'app-rx-document',
  imports: [TranslatePipe],
  template: `
    @if (url(); as src) {
      @if (pdf()) {
        <a class="pdf" [href]="src" target="_blank" rel="noopener">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M9 15h6M9 18h4" /></svg>
          <span>{{ 'rx.pdfFile' | t }}</span>
          <strong>{{ 'rx.openFile' | t }}</strong>
        </a>
      } @else {
        <a class="image" [class.compact]="compact()" [href]="src" target="_blank" rel="noopener" [attr.aria-label]="'rx.openFile' | t">
          <img [src]="src" [alt]="'rx.imageAlt' | t" loading="lazy" />
          @if (!compact()) {
            <span class="zoom">{{ 'rx.openFull' | t }}</span>
          }
        </a>
      }
    } @else {
      <div class="missing">{{ 'rx.noFile' | t }}</div>
    }
  `,
  styles: `
    :host { display: block; }
    .image { position: relative; display: block; overflow: hidden; border-radius: var(--radius-md); background: var(--color-surface-alt); border: 1px solid var(--color-border); }
    .image img { width: 100%; max-height: 520px; object-fit: contain; transition: transform var(--transition); }
    .image:hover img { transform: scale(1.02); }
    .image.compact img { width: 56px; height: 56px; object-fit: cover; }
    .zoom { position: absolute; inset-block-end: var(--space-2); inset-inline-end: var(--space-2); padding: 4px 10px; border-radius: var(--radius-full); background: rgba(53, 53, 53, 0.72); color: #fff; font-size: var(--font-size-xs); font-weight: 600; }
    .pdf { display: grid; justify-items: center; gap: var(--space-1); padding: var(--space-6) var(--space-4); border: 1px dashed var(--color-brand); border-radius: var(--radius-md); background: var(--color-primary-soft); color: var(--color-primary); text-align: center; }
    .pdf span { color: var(--color-text); font-size: var(--font-size-sm); }
    .missing { padding: var(--space-5); color: var(--color-muted); text-align: center; border: 1px dashed var(--color-border); border-radius: var(--radius-md); }
  `,
})
export class RxDocument {
  readonly url = input<string | null>(null);
  /** 56px thumbnail for tables */
  readonly compact = input(false);
  protected readonly pdf = computed(() => isPdf(this.url()));
}
