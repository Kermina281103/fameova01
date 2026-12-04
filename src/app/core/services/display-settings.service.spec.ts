import { TestBed } from '@angular/core/testing';
import { DisplaySettingsService } from './display-settings.service';

describe('DisplaySettingsService (reading comfort)', () => {
  const html = document.documentElement;

  beforeEach(() => {
    localStorage.removeItem('famenova.display');
    html.classList.remove('ds-text-large', 'ds-text-xlarge', 'ds-contrast', 'ds-reduce-motion');
  });

  afterEach(() => {
    localStorage.removeItem('famenova.display');
    html.classList.remove('ds-text-large', 'ds-text-xlarge', 'ds-contrast', 'ds-reduce-motion');
  });

  it('applies the chosen options as classes on <html> and remembers them', () => {
    const ds = TestBed.inject(DisplaySettingsService);
    ds.set('textSize', 'xlarge');
    ds.set('highContrast', true);
    TestBed.tick();
    expect(html.classList.contains('ds-text-xlarge')).toBeTrue();
    expect(html.classList.contains('ds-text-large')).toBeFalse();
    expect(html.classList.contains('ds-contrast')).toBeTrue();
    expect(JSON.parse(localStorage.getItem('famenova.display')!)).toEqual({ textSize: 'xlarge', highContrast: true, reduceMotion: false });
  });

  it('ignores a corrupted saved value', () => {
    localStorage.setItem('famenova.display', '{"textSize":"huge","highContrast":"yes"}');
    const ds = TestBed.inject(DisplaySettingsService);
    expect(ds.settings()).toEqual({ textSize: 'normal', highContrast: false, reduceMotion: false });
  });

  it('reset goes back to the defaults', () => {
    const ds = TestBed.inject(DisplaySettingsService);
    ds.set('reduceMotion', true);
    ds.reset();
    TestBed.tick();
    expect(html.classList.contains('ds-reduce-motion')).toBeFalse();
  });
});
