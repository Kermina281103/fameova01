import { Component, ElementRef, computed, input, signal, viewChild } from '@angular/core';
import { isPdf } from '../../../core/utils/api-url';
import { NgTemplateOutlet } from '@angular/common';
import { TranslatePipe } from '../../pipes/translate.pipe';

/**
 * Large preview of an uploaded prescription (JPG / PNG / WebP / PDF).
 * Images: zoom in/out, rotate, fit, full-screen view. PDF: embedded viewer + "open in a new tab".
 * The file itself is never modified: rotation/zoom are display only.
 */
@Component({
  selector: 'app-rx-viewer',
  imports: [TranslatePipe, NgTemplateOutlet],
  templateUrl: './rx-viewer.component.html',
  styleUrl: './rx-viewer.component.css',
  host: { '(document:keydown.escape)': 'closeFull()' },
})
export class RxViewer {
  readonly url = input<string | null>(null);

  protected readonly pdf = computed(() => !!this.url() && isPdf(this.url()!));
  protected readonly zoom = signal(1);
  protected readonly rotation = signal(0);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly full = signal(false);
  protected readonly transform = computed(() => `rotate(${this.rotation()}deg) scale(${this.zoom()})`);

  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  protected zoomBy(step: number): void {
    this.zoom.update((z) => Math.min(4, Math.max(0.5, Math.round((z + step) * 100) / 100)));
  }

  protected rotate(): void {
    this.rotation.update((r) => (r + 90) % 360);
  }

  protected reset(): void {
    this.zoom.set(1);
    this.rotation.set(0);
  }

  protected openFull(): void {
    this.full.set(true);
    this.dialog()?.nativeElement.showModal();
  }

  protected closeFull(): void {
    if (!this.full()) return;
    this.full.set(false);
    this.dialog()?.nativeElement.close();
  }
}
