import { Component, DestroyRef, inject, input, model, signal } from '@angular/core';
import { PRESCRIPTION_FILE_TYPES, PRESCRIPTION_MAX_BYTES } from '../../core/models/prescription.model';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

/**
 * Drop zone + file input for a prescription (JPG / PNG / WebP / PDF, up to 5 MB).
 *   <app-rx-file-picker [(file)]="file" [invalid]="submitted && !file" />
 * Images get a local preview (URL.createObjectURL, released afterwards).
 */
@Component({
  selector: 'app-rx-file-picker',
  imports: [TranslatePipe],
  template: `
    @if (!file()) {
      <!-- phones: the two ways people actually have a prescription, as big buttons -->
      <div class="quick">
        <label class="q cam" [for]="inputId() + '-cam'">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3l2-3h8l2 3h3v12H3z" /><circle cx="12" cy="13" r="4" /></svg>
          {{ 'rxUp.camera' | t }}
          <input #cam class="sr-only" type="file" [id]="inputId() + '-cam'" accept="image/*" capture="environment" (change)="pick(cam)" />
        </label>
        <button type="button" class="q" (click)="input.click()">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></svg>
          {{ 'rxUp.gallery' | t }}
        </button>
      </div>
    }
    <label
      class="zone"
      [for]="inputId()"
      [class.over]="dragOver()"
      [class.has-file]="!!file()"
      [class.invalid]="!!error() || invalid()"
      (dragover)="$event.preventDefault(); dragOver.set(true)"
      (dragleave)="dragOver.set(false)"
      (drop)="onDrop($event)">
      @if (file(); as f) {
        @if (preview(); as src) {
          <img [src]="src" alt="" class="preview" />
        } @else {
          <span class="icon" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></svg>
          </span>
        }
        <span class="name" dir="ltr">{{ f.name }}</span>
        <span class="ok">✓ {{ 'rxUp.ready' | t }}</span>
        <span class="hint">{{ 'rx.changeFile' | t }}</span>
      } @else {
        <span class="icon" aria-hidden="true">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5" /><path d="M12 3v12" /></svg>
        </span>
        <strong>{{ 'rx.dropTitle' | t }}</strong>
        <span class="hint">{{ 'rx.fileHint' | t }}</span>
      }
      <input #input class="sr-only" type="file" [id]="inputId()" [accept]="accept" (change)="pick(input)" />
    </label>
    @if (file()) {
      <button type="button" class="remove" (click)="clear()">{{ 'rxUp.remove' | t }}</button>
    }
    <p class="tip">{{ 'rxUp.tip' | t }}</p>
    @if (error()) {
      <span class="error" role="alert">{{ 'rx.fileInvalid' | t }}</span>
    } @else if (invalid()) {
      <span class="error" role="alert">{{ 'rx.fileRequired' | t }}</span>
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-1); }
    .zone { display: grid; justify-items: center; gap: var(--space-1); padding: var(--space-6) var(--space-4); border: 2px dashed var(--color-blush); border-radius: var(--radius-lg); background: var(--color-surface); text-align: center; cursor: pointer; transition: border-color var(--transition), background var(--transition); }
    .zone:hover, .zone.over { border-color: var(--color-primary); background: var(--color-primary-soft); }
    .zone:focus-within { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    .zone.invalid { border-color: var(--color-danger); }
    .zone.has-file { border-style: solid; border-color: var(--color-brand); }
    .icon { display: grid; place-items: center; width: 56px; height: 56px; border-radius: 50%; background: var(--color-primary-soft); color: var(--color-primary); }
    .preview { max-height: 180px; border-radius: var(--radius-md); object-fit: contain; }
    .name { font-weight: 600; font-size: var(--font-size-sm); word-break: break-all; }
    .hint { color: var(--color-muted); font-size: var(--font-size-xs); }
    .error { color: var(--color-danger); font-size: var(--font-size-xs); font-weight: 600; }
  `,
  styleUrl: './rx-file-picker-quick.css',
})
export class RxFilePicker {
  readonly file = model<File | null>(null);
  readonly inputId = input('rx-file');
  readonly invalid = input(false);

  protected readonly accept = PRESCRIPTION_FILE_TYPES.join(',');
  protected readonly preview = signal<string | null>(null);
  protected readonly error = signal(false);
  protected readonly dragOver = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.release());
  }

  protected pick(input: HTMLInputElement): void {
    this.use(input.files?.[0] ?? null);
    input.value = ''; // picking the same file again still fires (change)
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    this.use(event.dataTransfer?.files?.[0] ?? null);
  }

  protected clear(): void {
    this.release();
    this.preview.set(null);
    this.error.set(false);
    this.file.set(null);
  }

  private use(file: File | null): void {
    if (!file) return;
    const valid = (PRESCRIPTION_FILE_TYPES as readonly string[]).includes(file.type) && file.size <= PRESCRIPTION_MAX_BYTES;
    this.error.set(!valid);
    if (!valid) return;
    this.release();
    this.preview.set(file.type.startsWith('image/') ? URL.createObjectURL(file) : null);
    this.file.set(file);
  }

  private release(): void {
    const url = this.preview();
    if (url) URL.revokeObjectURL(url);
  }
}
