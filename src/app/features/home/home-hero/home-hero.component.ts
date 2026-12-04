import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { TranslationKey } from '../../../core/i18n/translations';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';

/**
 * Top of the home page: title, search box and the 4 benefits.
 * A separate component keeps home.ts focused on loading data,
 * and keeps each stylesheet small.
 */
@Component({
  selector: 'app-home-hero',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './home-hero.component.html',
  styleUrl: './home-hero.component.css',
})
export class HomeHero {
  private readonly router = inject(Router);

  protected readonly benefits: { title: TranslationKey; text: TranslationKey; icon: string }[] = [
    { title: 'home.benefitGenuine', text: 'home.benefitGenuineText', icon: 'shield' },
    { title: 'home.benefitCash', text: 'home.benefitCashText', icon: 'cash' },
    { title: 'home.benefitCard', text: 'home.benefitCardText', icon: 'card' },
    { title: 'home.benefitPharmacist', text: 'home.benefitPharmacistText', icon: 'pharmacist' },
  ];

  protected search(term: string): void {
    const search = term.trim();
    this.router.navigate(['/products'], { queryParams: search ? { search } : {} });
  }
}