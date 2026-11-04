import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink, TranslatePipe],
  template: `
    <section class="container section not-found">
      <span class="code">404</span>
      <h1>{{ 'notFound.title' | t }}</h1>
      <p>{{ 'notFound.text' | t }}</p>
      <a routerLink="/" class="btn btn-primary">{{ 'notFound.back' | t }}</a>
    </section>
  `,
  styles: `
    .not-found {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-3);
      text-align: center;
    }
    .code {
      font-size: 72px;
      font-weight: 300;
      line-height: 1;
      color: var(--color-brand);
    }
    p { color: var(--color-muted); margin-bottom: var(--space-3); }
  `,
})
export class NotFound {}