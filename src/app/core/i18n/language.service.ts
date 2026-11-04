import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { TRANSLATIONS, TranslationKey } from './translations';
import { DOCUMENT } from '@angular/common';

export type Lang = 'ar' | 'en';

const STORAGE_KEY = 'famenova.lang';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);

  /** The current language. The only "source of truth". */
  readonly lang = signal<Lang>(readSavedLang());

  /** Derived from lang: never set it directly. */
  readonly dir = computed(() => (this.lang() === 'ar' ? 'rtl' : 'ltr'));

  constructor() {
    // Runs once now, then every time lang() changes.
    effect(() => {
      const html = this.document.documentElement;
      html.lang = this.lang();
      html.dir = this.dir();
      try {
        localStorage.setItem(STORAGE_KEY, this.lang());
      } catch {
        // storage blocked (private mode): the app still works
      }
    });
  }

  toggle(): void {
    this.lang.update((current) => (current === 'ar' ? 'en' : 'ar'));
  }

  /** translate('cart.count', { n: 3 }) replaces {n} with 3 */
  translate(key: TranslationKey, params?: Record<string, string | number>): string {
    let text: string = TRANSLATIONS[key]?.[this.lang()] ?? key;
    if (params) {
      for (const [name, value] of Object.entries(params)) {
        text = text.replaceAll(`{${name}}`, String(value));
      }
    }
    return text;
  }
}

function readSavedLang(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}