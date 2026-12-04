import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { TranslatePipe } from '../../pipes/translate.pipe';

/** Placed once in app.component.html; shows ToastService.toasts() */
@Component({
  selector: 'app-toast',
  imports: [RouterLink, TranslatePipe],
  template: `
    <div class="stack" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast" [class]="toast.type">
          <span>{{ toast.key | t: toast.params }}</span>
          @if (toast.link; as link) {
            <a [routerLink]="link.url" (click)="toastService.dismiss(toast.id)">{{ link.key | t }}</a>
          }
          <button type="button" (click)="toastService.dismiss(toast.id)" [attr.aria-label]="'common.close' | t">×</button>
        </div>
      }
    </div>
  `,
  styles: `
    .stack {
      position: fixed;
      bottom: var(--space-5);
      inset-inline: 0;
      z-index: 100;
      display: grid;
      gap: var(--space-2);
      width: min(420px, calc(100% - 32px));
      margin-inline: auto;
    }
    /* phones: above the bottom tab bar */
    @media (max-width: 760px) { .stack { bottom: calc(84px + env(safe-area-inset-bottom)); } }
    .toast {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-3) var(--space-4);
      background: var(--color-text);
      color: #fff;
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-md);
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    .toast span { flex: 1; }
    .toast.error { background: var(--color-danger); }
    a { color: var(--color-blush); text-decoration: underline; }
    button { background: none; border: none; color: inherit; font-size: 20px; line-height: 1; cursor: pointer; }
  `,
})
export class Toast {
  protected readonly toastService = inject(ToastService);
}