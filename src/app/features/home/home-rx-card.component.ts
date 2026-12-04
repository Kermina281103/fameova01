import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

/** First thing on the home page: the prescription upload, one tap away (hidden for admins) */
@Component({
  selector: 'app-home-rx-card',
  imports: [RouterLink, TranslatePipe],
  template: `
    @if (!auth.isAdmin()) {
      <section class="container">
        <div class="card">
          <span class="ico" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /><path d="M9 14h6M12 11v6" /></svg>
          </span>
          <div class="txt">
            <h2>{{ 'homeRx.title' | t }}</h2>
            <p>{{ 'homeRx.text' | t }}</p>
          </div>
          <div class="acts">
            <a routerLink="/prescriptions/new" class="go">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3l2-3h8l2 3h3v12H3z" /><circle cx="12" cy="13" r="4" /></svg>
              {{ 'header.uploadRx' | t }}
            </a>
            @if (auth.isCustomer()) {
              <a routerLink="/prescriptions" class="mine">{{ 'rx.myTitle' | t }}</a>
            }
          </div>
        </div>
      </section>
    }
  `,
  styles: `
    .container { margin-top: var(--space-4); }
    .card { display: flex; align-items: center; gap: var(--space-4); padding: var(--space-5); border-radius: var(--radius-lg); background: var(--color-primary); color: #fff; }
    .ico { display: grid; place-items: center; width: 56px; height: 56px; flex: none; border-radius: var(--radius-md); background: rgba(255, 255, 255, 0.16); }
    .txt { flex: 1; min-width: 0; }
    h2 { margin: 0; font-size: var(--font-size-xl); font-weight: 800; }
    p { margin: 2px 0 0; opacity: 0.94; }
    .acts { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .go, .mine { display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2); min-height: 52px; padding: 0 var(--space-5); border-radius: var(--radius-md); font-weight: 800; text-decoration: none; }
    .go { background: #fff; color: var(--color-primary); font-size: var(--font-size-lg); }
    .mine { border: 1px solid rgba(255, 255, 255, 0.6); color: #fff; }
    @media (max-width: 760px) {
      .card { flex-wrap: wrap; padding: var(--space-4); }
      .acts { width: 100%; }
      .go { flex: 1 1 100%; }
      .mine { flex: 1 1 100%; min-height: 46px; }
    }
  `,
})
export class HomeRxCard {
  protected readonly auth = inject(AuthService);
}
