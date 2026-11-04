import { Component } from '@angular/core';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

/** Temporary page: replaced by the real homepage in Step 2. */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [TranslatePipe],
  template: `
    <section class="container section placeholder">
      <p>{{ 'home.comingSoon' | t }}</p>
    </section>
  `,
  styles: `
    .placeholder {
      min-height: 40vh;
      display: grid;
      place-items: center;
      color: var(--color-muted);
    }
  `,
})
export class Home {}
