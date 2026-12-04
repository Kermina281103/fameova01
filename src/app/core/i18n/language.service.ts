import { DOCUMENT, Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TRANSLATIONS, TranslationKey } from './translations';

export type Lang = 'ar' | 'en';

const STORAGE_KEY = 'famenova.lang';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);

  /** true in the browser, false on the SSR server / during prerender */
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /**
   * The current language. The only "source of truth".
   * Server / prerender: always 'ar' (there is no localStorage there).
   * Browser: the saved choice, or 'ar' the first time.
   */
  readonly lang = signal<Lang>(this.isBrowser ? readSavedLang() : 'ar');

  /** Derived from lang: never set it directly. */
  readonly dir = computed(() => (this.lang() === 'ar' ? 'rtl' : 'ltr'));

  constructor() {
    // Runs once now, then every time lang() changes.
    effect(() => {
      const html = this.document.documentElement;
      html.lang = this.lang();
      html.dir = this.dir();

      if (this.isBrowser) {
        saveLang(this.lang());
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
    return 'ar'; // storage blocked (private mode)
  }
}

function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // storage blocked: the app still works, the choice just isn't remembered
  }
}