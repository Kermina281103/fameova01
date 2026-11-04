import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslationKey } from '../../core/i18n/translations';

/**
 * {{ 'nav.home' | t }}
 * {{ 'cart.count' | t: { n: 3 } }}
 *
 * pure: false -> runs again whenever the view is re-checked.
 * Because translate() reads the `lang` signal, Angular knows to re-check
 * the view when the language changes.
 */
@Pipe({ name: 't', pure: false ,standalone: true})
export class TranslatePipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(key: TranslationKey, params?: Record<string, string | number>): string {
    return this.language.translate(key, params);
  }
}