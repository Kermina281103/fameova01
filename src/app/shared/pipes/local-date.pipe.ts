import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { parseUtc } from '../../core/utils/date';

/**
 * {{ order.orderDate | localDate }}            -> 12 Nov 2026  /  ١٢ نوفمبر ٢٠٢٦
 * {{ order.orderDate | localDate: 'datetime' }} -> with the time
 *
 * Uses the browser's Intl API, so no Angular locale data has to be registered.
 * pure: false because the output depends on the current language.
 */
@Pipe({ name: 'localDate', pure: false })
export class LocalDatePipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(value: string | null | undefined, style: 'date' | 'datetime' = 'date'): string {
    if (!value) return '';
    const time = parseUtc(value);
    if (Number.isNaN(time)) return '';

    const locale = this.language.lang() === 'ar' ? 'ar-EG' : 'en-GB';
    return new Date(time).toLocaleString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      ...(style === 'datetime' ? { hour: '2-digit', minute: '2-digit' } : {}),
    });
  }
}