import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AppRoles } from '../../core/auth/auth.model';
import { AuthService } from '../../core/auth/auth.service';
import { TranslationKey } from '../../core/i18n/translations';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { Breadcrumb, BreadcrumbItem } from '../../shared/ui/breadcrumb/breadcrumb.component';

/**
 * The backend has no "GET /me" or "update profile" endpoint,
 * so everything here comes from the login/refresh response (AuthService.user).
 */
@Component({
  selector: 'app-account',
  imports: [RouterLink, TranslatePipe, Breadcrumb],
  templateUrl: './account.component.html',
  styleUrl: './account.component.css',
})
export class Account {
  protected readonly auth = inject(AuthService);

  protected readonly breadcrumb: BreadcrumbItem[] = [
    { key: 'nav.home', url: '/' },
    { key: 'account.title' },
  ];

  /** First letter for the avatar circle */
  protected readonly initial = computed(() => (this.auth.user()?.fullName.trim()[0] ?? '?').toUpperCase());

  /** Typed key for a role name coming from the token */
  protected roleKey(role: string): TranslationKey {
    switch (role) {
      case AppRoles.Admin:
        return 'role.Admin';
      case AppRoles.Pharmacist:
        return 'role.Pharmacist';
      case AppRoles.Customer:
        return 'role.Customer';
      default:
        return 'status.unknown';
    }
  }

  protected readonly busyAll = signal(false);
  protected readonly allFailed = signal(false);

  protected logout(): void {
    this.auth.logout();
  }

  protected logoutAll(): void {
    if (this.busyAll()) return;
    this.busyAll.set(true);
    this.allFailed.set(false);
    this.auth.logoutAllDevices().subscribe({
      // on success AuthService ends the session and navigates home
      error: () => {
        this.busyAll.set(false);
        this.allFailed.set(true);
      },
    });
  }
}