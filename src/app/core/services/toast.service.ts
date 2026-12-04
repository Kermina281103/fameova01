import { Injectable, signal } from '@angular/core';
import { TranslationKey } from '../i18n/translations';

export interface Toast {
  id: number;
  key: TranslationKey;
  params?: Record<string, string | number>;
  type: 'success' | 'error' | 'info';
  /** optional link shown inside the toast, e.g. "View cart" */
  link?: { key: TranslationKey; url: string };
}


@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<Toast[]>([]);

  show(toast: Omit<Toast, 'id'>, durationMs = 3500): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list.slice(-2), { ...toast, id }]); // max 3 on screen
    setTimeout(() => this.dismiss(id), durationMs);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}