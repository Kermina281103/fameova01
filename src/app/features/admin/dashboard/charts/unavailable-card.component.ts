import { Component, input } from '@angular/core';
import { TranslationKey } from '../../../../core/i18n/translations';
import { TranslatePipe } from '../../../../shared/pipes/translate.pipe';

/**
 * An analytics block that CANNOT show real data yet.
 * Says why and which backend item (BACKEND_ISSUES.md) unlocks it — never a fake chart.
 */
@Component({
  selector: 'app-unavailable-card',
  imports: [TranslatePipe],
  template: `
    <div class="box" role="note">
      <span class="icon" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18" /><path d="M7 15h2M11 11h2M15 7h2" stroke-dasharray="2 2" /></svg>
      </span>
      <strong>{{ 'dash.unavailableTitle' | t }}</strong>
      <p>{{ text() | t }}</p>
      <code dir="ltr">BACKEND_ISSUES.md · {{ code() }}</code>
    </div>
  `,
  styles: `
    .box { display: grid; justify-items: start; gap: var(--space-1); padding: var(--space-4); border: 1px dashed var(--color-border); border-radius: var(--radius-md); background: var(--color-surface-alt); }
    .icon { display: grid; place-items: center; width: 40px; height: 40px; margin-bottom: var(--space-1); border-radius: 50%; background: var(--color-surface); color: var(--color-muted); }
    p { color: var(--color-muted); font-size: var(--font-size-sm); }
    code { font-size: var(--font-size-xs); color: var(--color-primary); }
  `,
})
export class UnavailableCard {
  readonly text = input.required<TranslationKey>();
  readonly code = input.required<string>();
}
