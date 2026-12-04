import { Component, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

/** Search box -> /products?search=... (the catalog already reads that query param) */
@Component({
  selector: 'app-header-search',
  imports: [TranslatePipe],
  template: `
    <form class="search" role="search" (submit)="$event.preventDefault(); go(box)">
      <svg class="lens" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <label class="sr-only" [for]="inputId()">{{ 'header.search' | t }}</label>
      <input #box [id]="inputId()" type="search" enterkeyhint="search" autocomplete="off" [placeholder]="'header.searchPlaceholder' | t" />
      <button type="submit">{{ 'header.searchGo' | t }}</button>
    </form>
  `,
  styles: `
    :host { display: block; }
    .search { position: relative; display: flex; align-items: center; height: 46px; padding-inline: 44px 5px; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-full); transition: border-color var(--transition), box-shadow var(--transition); }
    .search:focus-within { border-color: var(--color-brand); box-shadow: 0 0 0 4px var(--color-primary-soft); }
    .lens { position: absolute; inset-inline-start: 16px; color: var(--color-muted); }
    input { flex: 1; min-width: 0; height: 100%; border: 0; background: none; font-size: var(--font-size-sm); }
    input:focus { outline: none; }
    input::placeholder { color: #A39C97; }
    button { height: 36px; padding: 0 18px; border: 0; border-radius: var(--radius-full); background: var(--color-primary); color: #fff; font-size: var(--font-size-sm); font-weight: 600; cursor: pointer; transition: background var(--transition); }
    button:hover { background: var(--color-primary-hover); }
  `,
})
export class HeaderSearch {
  private readonly router = inject(Router);
  readonly inputId = input('site-search');
  readonly searched = output<void>();

  protected go(box: HTMLInputElement): void {
    const term = box.value.trim();
    this.router.navigate(['/products'], { queryParams: { search: term || null } });
    box.blur();
    this.searched.emit();
  }
}
