import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/http/api-error';
import { TranslationKey } from '../../../core/i18n/translations';
import { ToastService } from '../../../core/services/toast.service';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { errorMessage, safeReturnUrl } from '../validation';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './login.component.html',
  styleUrl: '../auth-form.css',
})
export class Login implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  // ---- query params: /login?returnUrl=/checkout&email=a@b.com&verified=1 ----
  readonly returnUrl = input<string>();
  readonly email = input<string>();
  readonly verified = input<string>();
  readonly reset=input<string>();

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    remember: [false],
  });

  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorKey = signal<TranslationKey | null>(null);
  /** 403 from the backend: the account exists but the email is not verified */
  protected readonly needsVerification = signal(false);

  protected readonly errorMessage = errorMessage;

  ngOnInit(): void {
    // Coming back from /verify-email: fill the email for the user
    if (this.email()) this.form.controls.email.setValue(this.email()!);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.submitting()) return; // no double submit

    this.submitting.set(true);
    this.errorKey.set(null);
    this.needsVerification.set(false);

    const { email, password, remember } = this.form.getRawValue();

    this.auth.login({ email, password }, remember).subscribe({
      next: (user) => {
        this.toast.show({ type: 'success', key: 'auth.welcome', params: { name: user.fullName } });
        this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const status = err instanceof ApiError ? err.status : 500;
        if (status === 401) this.errorKey.set('auth.invalidCredentials');
        else if (status === 403) this.needsVerification.set(true);
        else if (status === 0) this.errorKey.set('common.serverDown');
        else this.errorKey.set('common.genericError');
      },
    });
  }
}