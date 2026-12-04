import { Component, input } from '@angular/core';
import { TranslationKey } from '../../../core/i18n/translations';
import { TranslatePipe } from '../../pipes/translate.pipe';


@Component({
  selector: 'app-state-message',
  imports: [TranslatePipe],
  template: `
    <div class="state" [class.error]="type() === 'error'" [attr.role]="type() === 'error' ? 'alert' : 'status'">
      <span class="icon" aria-hidden="true">
        @if (type() === 'error') {
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></svg>
        } @else {
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>
        }
      </span>
      <h3>{{ title() | t }}</h3>
      @if (message(); as message) {
        <p>{{ message | t }}</p>
      }
      <div class="actions"><ng-content /></div>
    </div>
  `,
  styles: `
    .state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-7) var(--space-4);
      text-align: center;
      background: var(--color-surface);
      border: 1px dashed var(--color-border);
      border-radius: var(--radius-lg);
    }
    .icon {
      display: grid;
      place-items: center;
      width: 64px;
      height: 64px;
      margin-bottom: var(--space-2);
      border-radius: 50%;
      background: var(--color-primary-soft);
      color: var(--color-primary);
    }
    .error .icon { background: var(--color-danger-soft); color: var(--color-danger); }
    h3 { font-size: var(--font-size-lg); }
    p { max-width: 420px; color: var(--color-muted); }
    .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-2); margin-top: var(--space-2); }
    .actions:empty { display: none; }
  `,
})
export class StateMessage {
  readonly type = input<'empty' | 'error'>('empty');
  readonly title = input.required<TranslationKey>();
  readonly message = input<TranslationKey | null>(null);
}