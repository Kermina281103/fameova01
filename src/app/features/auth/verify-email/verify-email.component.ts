import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/http/api-error';
import { TranslationKey } from '../../../core/i18n/translations';
import { ToastService } from '../../../core/services/toast.service';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';

import { OTP_PATTERN, errorMessage } from '../validation';
import { createCooldown } from '../../../core/auth/cooldown';

/** Backend: OtpService refuses a new code within 60 seconds of the previous one */
const RESEND_COOLDOWN_SECONDS = 60;

/**
 * POST /api/Otp/verify  { email, code }  -> marks EmailConfirmed = true
 * POST /api/Otp/send    { email }        -> sends a new code (same answer whether the account exists or not)
 */
@Component({
  selector: 'app-verify-email',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './verify-email.component.html',
  styleUrl: '../auth-form.css',
})
export class VerifyEmail implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  // /verify-email?email=a@b.com&returnUrl=/checkout
  readonly email = input<string>();
  readonly returnUrl = input<string>();

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    code: ['', [Validators.required, Validators.pattern(OTP_PATTERN)]],
  });

  protected readonly submitting = signal(false);
  protected readonly errorKey = signal<TranslationKey | null>(null);
  /** Seconds left before "Resend" is allowed again */
  protected readonly cooldown = createCooldown(RESEND_COOLDOWN_SECONDS);

  protected readonly errorMessage = errorMessage;

  ngOnInit(): void {
    if (this.email()) {
      this.form.controls.email.setValue(this.email()!);
      // We arrive here right after registering: a code was just sent
      this.cooldown.start();
    }
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.submitting()) return;

    this.submitting.set(true);
    this.errorKey.set(null);
    const { email, code } = this.form.getRawValue();

    this.auth.verifyOtp(email, code).subscribe({
      next: () => {
        this.toast.show({ type: 'success', key: 'auth.verified' });
        this.router.navigate(['/login'], {
          queryParams: { email, verified: 1, returnUrl: this.returnUrl() || null },
        });
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const status = err instanceof ApiError ? err.status : 500;
        this.errorKey.set(status === 400 || status === 422 ? 'auth.invalidCode' : status === 0 ? 'common.serverDown' : 'common.genericError');
      },
    });
  }

  protected resend(): void {
    const email = this.form.controls.email;
    if (email.invalid) {
      email.markAsTouched();
      return;
    }
    if (this.cooldown.remaining() > 0) return;

    this.errorKey.set(null);
    this.auth.sendOtp(email.value).subscribe({
      next: () => {
        this.toast.show({ type: 'info', key: 'auth.codeSent' });
        this.cooldown.start();
      },
      error: (err: unknown) => {
        const status = err instanceof ApiError ? err.status : 500;
        this.errorKey.set(status === 400 ? 'auth.tooSoon' : status === 0 ? 'common.serverDown' : 'common.genericError');
      },
    });
  }
}