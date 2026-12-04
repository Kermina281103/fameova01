import { DOCUMENT, Injectable, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type TextSize = 'normal' | 'large' | 'xlarge';

export interface DisplaySettings {
  textSize: TextSize;
  highContrast: boolean;
  reduceMotion: boolean;
}

const STORAGE_KEY = 'famenova.display';
const DEFAULTS: DisplaySettings = { textSize: 'normal', highContrast: false, reduceMotion: false };

/**
 * Reading comfort chosen by the user (/settings/display), applied as classes on <html>:
 *   ds-text-large / ds-text-xlarge  -> bigger type tokens (styles.css)
 *   ds-contrast                      -> darker text, borders and muted colors
 *   ds-reduce-motion                 -> no animations / transitions
 * Saved in localStorage on this device only (no account data, nothing sent to the server).
 */
@Injectable({ providedIn: 'root' })
export class DisplaySettingsService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly settings = signal<DisplaySettings>(this.isBrowser ? read() : DEFAULTS);

  constructor() {
    effect(() => {
      const s = this.settings();
      const cl = this.document.documentElement.classList;
      cl.toggle('ds-text-large', s.textSize === 'large');
      cl.toggle('ds-text-xlarge', s.textSize === 'xlarge');
      cl.toggle('ds-contrast', s.highContrast);
      cl.toggle('ds-reduce-motion', s.reduceMotion);
      if (this.isBrowser) save(s);
    });
  }

  set<K extends keyof DisplaySettings>(key: K, value: DisplaySettings[K]): void {
    this.settings.update((s) => ({ ...s, [key]: value }));
  }

  reset(): void {
    this.settings.set(DEFAULTS);
  }
}

function read(): DisplaySettings {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<DisplaySettings> | null;
    if (!raw || typeof raw !== 'object') return DEFAULTS;
    return {
      textSize: raw.textSize === 'large' || raw.textSize === 'xlarge' ? raw.textSize : 'normal',
      highContrast: raw.highContrast === true,
      reduceMotion: raw.reduceMotion === true,
    };
  } catch {
    return DEFAULTS;
  }
}

function save(s: DisplaySettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // storage blocked: the setting works for this visit only
  }
}
