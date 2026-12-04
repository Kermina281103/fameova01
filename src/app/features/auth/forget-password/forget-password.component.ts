import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/http/api-error';
import { TranslationKey } from '../../../core/i18n/translations';
import { ToastService } from '../../../core/services/toast.service';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { OTP_PATTERN, PASSWORD_PATTERN, errorMessage, passwordsMatch } from '../validation';
import { createCooldown } from '../../../core/auth/cooldown';

/** Backend OtpService: one code per minute */
const RESEND_COOLDOWN_SECONDS = 60;

/**
 * Two steps on one page:
 *  1) "email"  -> POST /api/Auth/forget-password  (a 6-digit code is emailed)
 *  2) "reset"  -> POST /api/Auth/reset-password   { email, otpCode, newPassword }
 * Then -> /login?email=...&reset=1
 */
@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './forget-password.component.html',
  styleUrl: '../auth-form.css',
})
export class ForgotPassword implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** /forgot-password?email=a@b.com (from the login page) */
  readonly email = input<string>();

  protected readonly step = signal<'email' | 'reset'>('email');

  protected readonly emailForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected readonly resetForm = this.fb.group(
    {
      code: ['', [Validators.required, Validators.pattern(OTP_PATTERN)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(PASSWORD_PATTERN)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorKey = signal<TranslationKey | null>(null);
  /** Backend details for a failed reset ("Invalid or expired code." or Identity password rules) */
  protected readonly details = signal<string[]>([]);
  protected readonly cooldown = createCooldown(RESEND_COOLDOWN_SECONDS);

  protected readonly errorMessage = errorMessage;

  ngOnInit(): void {
    if (this.email()) this.emailForm.controls.email.setValue(this.email()!);
  }

  protected mismatch(): boolean {
    const confirm = this.resetForm.controls.confirmPassword;
    return this.resetForm.hasError('passwordMismatch') && (confirm.touched || confirm.dirty);
  }

  /** Step 1 (and "Resend code" in step 2) */
  protected sendCode(): void {
    const email = this.emailForm.controls.email;
    if (email.invalid) {
      email.markAsTouched();
      return;
    }
    if (this.submitting() || this.cooldown.remaining() > 0) return;

    this.submitting.set(true);
    this.clearErrors();

    this.auth.forgotPassword(email.value.trim()).subscribe({
      next: () => {
        this.submitting.set(false);
        this.cooldown.start();
        this.toast.show({ type: 'info', key: 'auth.resetCodeSent' });
        this.step.set('reset');
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const status = err instanceof ApiError ? err.status : 500;
        if (status === 400) {
          // A code was sent less than a minute ago: it is still valid, go on to step 2
          this.errorKey.set('auth.tooSoon');
          this.step.set('reset');
        } else {
          this.errorKey.set(status === 0 ? 'common.serverDown' : 'common.genericError');
        }
      },
    });
  }

  /** Step 2 */
  protected reset(): void {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }
    if (this.submitting()) return;

    this.submitting.set(true);
    this.clearErrors();

    const email = this.emailForm.controls.email.value.trim();
    const { code, password } = this.resetForm.getRawValue();

    this.auth.resetPassword(email, code, password).subscribe({
      next: () => {
        this.toast.show({ type: 'success', key: 'auth.passwordChanged' });
        this.router.navigate(['/login'], { queryParams: { email, reset: 1 } });
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const status = err instanceof ApiError ? err.status : 500;
        if (status === 400 && err instanceof ApiError) {
          this.errorKey.set('auth.resetFailed');
          // Identity errors are joined with " | " by the backend
          this.details.set(err.message.split('|').map((m) => m.trim()).filter(Boolean));
        } else {
          this.errorKey.set(status === 0 ? 'common.serverDown' : 'common.genericError');
        }
      },
    });
  }

  /** "Use another email" */
  protected back(): void {
    this.clearErrors();
    this.resetForm.reset();
    this.step.set('email');
  }

  private clearErrors(): void {
    this.errorKey.set(null);
    this.details.set([]);
  }
}