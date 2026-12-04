import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslationKey } from '../../core/i18n/translations';
import { LanguageService } from '../../core/i18n/language.service';
import { DisplaySettingsService, TextSize } from '../../core/services/display-settings.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

/**
 * /settings/display — reading comfort: text size, high contrast, reduced motion, language.
 * Everything is applied immediately and remembered on this device (DisplaySettingsService).
 */
@Component({
  selector: 'app-display-settings',
  imports: [RouterLink, TranslatePipe],
  template: `
    <div class="container page">
      <h1 class="page-title">{{ 'display.title' | t }}</h1>
      <p class="muted">{{ 'display.intro' | t }}</p>

      <section class="panel">
        <h2 id="ds-size">{{ 'display.textSize' | t }}</h2>
        <div class="choices" role="radiogroup" aria-labelledby="ds-size">
          @for (o of sizes; track o.value) {
            <button type="button" role="radio" class="choice" [class]="'choice ' + o.value"
              [attr.aria-checked]="ds.settings().textSize === o.value" (click)="ds.set('textSize', o.value)">
              {{ o.key | t }}
            </button>
          }
        </div>
        <p class="preview">{{ 'display.preview' | t }}</p>
      </section>

      <section class="panel toggles">
        <label class="toggle">
          <span><strong>{{ 'display.contrast' | t }}</strong><small>{{ 'display.contrastHint' | t }}</small></span>
          <input type="checkbox" [checked]="ds.settings().highContrast" (change)="ds.set('highContrast', $any($event.target).checked)" />
        </label>
        <label class="toggle">
          <span><strong>{{ 'display.motion' | t }}</strong><small>{{ 'display.motionHint' | t }}</small></span>
          <input type="checkbox" [checked]="ds.settings().reduceMotion" (change)="ds.set('reduceMotion', $any($event.target).checked)" />
        </label>
      </section>

      <section class="panel">
        <h2 id="ds-lang">{{ 'display.language' | t }}</h2>
        <div class="choices two" role="radiogroup" aria-labelledby="ds-lang">
          <button type="button" role="radio" class="choice" [attr.aria-checked]="language.lang() === 'ar'" (click)="setLang('ar')" lang="ar">العربية</button>
          <button type="button" role="radio" class="choice" [attr.aria-checked]="language.lang() === 'en'" (click)="setLang('en')" lang="en">English</button>
        </div>
      </section>

      <div class="foot">
        <button type="button" class="btn btn-outline" (click)="ds.reset()">{{ 'display.reset' | t }}</button>
        <a routerLink="/" class="btn btn-primary">{{ 'display.done' | t }}</a>
      </div>
    </div>
  `,
  styles: `
    .page { display: grid; gap: var(--space-4); max-width: 640px; padding-block: var(--space-5); }
    .page-title, .muted { margin: 0; }
    .panel { display: grid; gap: var(--space-3); }
    .panel h2 { margin: 0; font-size: var(--font-size-lg); }
    .choices { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-2); }
    .choices.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .choice { min-height: 56px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-bg); color: var(--color-text); font: inherit; font-weight: 600; cursor: pointer; }
    .choice[aria-checked='true'] { border: 2px solid var(--color-primary); background: var(--color-primary-soft); color: var(--color-primary); font-weight: 800; }
    .choice.normal { font-size: 15px; } .choice.large { font-size: 18px; } .choice.xlarge { font-size: 21px; }
    .preview { margin: 0; padding: var(--space-3); border-radius: var(--radius-sm); background: var(--color-bg); font-size: var(--font-size-base); line-height: 1.7; }
    .toggles { gap: 0; padding-block: var(--space-2); }
    .toggle { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); min-height: 64px; cursor: pointer; }
    .toggle + .toggle { border-top: 1px solid var(--color-border); }
    .toggle span { display: grid; }
    .toggle small { color: var(--color-muted); font-size: var(--font-size-sm); }
    .toggle input { width: 24px; height: 24px; accent-color: var(--color-primary); flex: none; }
    .foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--space-2); }
  `,
})
export class DisplaySettings {
  protected readonly ds = inject(DisplaySettingsService);
  protected readonly language = inject(LanguageService);

  protected readonly sizes: { value: TextSize; key: TranslationKey }[] = [
    { value: 'normal', key: 'display.normal' },
    { value: 'large', key: 'display.large' },
    { value: 'xlarge', key: 'display.xlarge' },
  ];

  protected setLang(lang: 'ar' | 'en'): void {
    if (this.language.lang() !== lang) this.language.toggle();
  }
}
