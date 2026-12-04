import { Component, DestroyRef, inject, input, model, signal } from '@angular/core';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * <app-image-picker [(file)]="image" [currentUrl]="category.imageUrl" [required]="true" />
 *
 * - model() = two-way binding: the parent reads the chosen File (or null)
 * - shows a preview with URL.createObjectURL (a temporary local URL, freed afterwards)
 * - checks type and size BEFORE uploading
 */
@Component({
  selector: 'app-image-picker',
  imports: [TranslatePipe],
  template: `
    <div class="picker">
      @if (preview() ?? currentUrl(); as src) {
        <img [src]="src" alt="" class="preview" />
      } @else {
        <span class="preview empty" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 17-5-5-9 8" /></svg>
        </span>
      }
      <div class="side">
        <input
          #fileInput
          [id]="inputId()"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          (change)="pick(fileInput)"
          [attr.aria-invalid]="!!error() || invalid()" />
        <span class="hint">{{ (currentUrl() ? 'admin.keepImage' : 'admin.imageHint') | t }}</span>
        @if (error()) {
          <span class="error">{{ 'admin.imageInvalid' | t }}</span>
        } @else if (invalid()) {
          <span class="error">{{ 'admin.imageRequired' | t }}</span>
        }
      </div>
    </div>
  `,
  styles: `
    .picker { display: flex; align-items: center; gap: var(--space-3); }
    .preview { width: 72px; height: 72px; flex: none; border-radius: var(--radius-md); object-fit: cover; background: var(--color-surface-alt); }
    .empty { display: grid; place-items: center; color: var(--color-muted); }
    .side { display: grid; gap: var(--space-1); min-width: 0; }
    input { font-size: var(--font-size-sm); max-width: 100%; }
    .hint { color: var(--color-muted); font-size: var(--font-size-xs); }
    .error { color: var(--color-danger); font-size: var(--font-size-xs); font-weight: 600; }
  `,
})
export class ImagePicker {
  readonly file = model<File | null>(null);
  readonly currentUrl = input<string | null>(null);
  /** id for the <label for="..."> of the parent */
  readonly inputId = input('image');
  /** the parent says "required and still empty" (after submit) */
  readonly invalid = input(false);

  protected readonly preview = signal<string | null>(null);
  protected readonly error = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.revoke());
  }

  protected pick(element: HTMLInputElement): void {
    const chosen = element.files?.[0] ?? null;
    this.revoke();
    this.error.set(false);

    if (!chosen) {
      this.file.set(null);
      return;
    }
    if (!TYPES.includes(chosen.type) || chosen.size > MAX_BYTES) {
      this.error.set(true);
      this.file.set(null);
      element.value = ''; // let the user pick the same file again after fixing it
      return;
    }
    this.preview.set(URL.createObjectURL(chosen));
    this.file.set(chosen);
  }

  private revoke(): void {
    const url = this.preview();
    if (url) URL.revokeObjectURL(url);
    this.preview.set(null);
  }
}