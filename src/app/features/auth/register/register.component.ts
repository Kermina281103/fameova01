import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/http/api-error';
import { TranslationKey } from '../../../core/i18n/translations';
import { ToastService } from '../../../core/services/toast.service';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { EGYPT_PHONE_PATTERN, PASSWORD_PATTERN, errorMessage, passwordsMatch } from '../validation';

/**
 * POST /api/Auth/register  [FromForm] RegisterDto { Email, Password, FirstName, LastName, PhoneNumber? }
 * The backend creates the user (role Customer), emails a 6-digit OTP,
 * and refuses login until the email is verified -> we go to /verify-email next.
 */
@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './register.component.html',
  styleUrl: '../auth-form.css',
})
export class Register {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly returnUrl = input<string>();

  protected readonly form = this.fb.group(
    {
      firstName: ['', [Validators.required, Validators.minLength(2)]],
      lastName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.pattern(EGYPT_PHONE_PATTERN)]], // optional in RegisterDto
      password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(PASSWORD_PATTERN)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorKey = signal<TranslationKey | null>(null);
  /** Extra details from the backend (e.g. Identity errors), shown under the message */
  protected readonly serverErrors = signal<string[]>([]);

  protected readonly errorMessage = errorMessage;

  protected mismatch(): boolean {
    const confirm = this.form.controls.confirmPassword;
    return this.form.hasError('passwordMismatch') && (confirm.touched || confirm.dirty);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.submitting()) return;

    this.submitting.set(true);
    this.errorKey.set(null);
    this.serverErrors.set([]);

    const v = this.form.getRawValue();
    this.auth
      .register({
        email: v.email,
        password: v.password,
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        phoneNumber: v.phone || undefined,
      })
      .subscribe({
        next: () => {
          this.toast.show({ type: 'success', key: 'auth.registered' });
          this.router.navigate(['/verify-email'], {
            queryParams: { email: v.email, returnUrl: this.returnUrl() || null },
          });
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          const status = err instanceof ApiError ? err.status : 500;
          if (status === 409) this.errorKey.set('auth.emailTaken');
          else if (status === 0) this.errorKey.set('common.serverDown');
          else {
            this.errorKey.set('auth.registerFailed');
            // Identity errors are joined with "|" by the backend (AuthService.RegisterAsync)
            if (err instanceof ApiError) {
              this.serverErrors.set(err.errors.flatMap((e) => e.split('|')).filter(Boolean));
            }
          }
        },
      });
  }
}