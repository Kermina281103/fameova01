import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { TranslationKey } from '../../core/i18n/translations';

/** Egyptian mobile: 010 / 011 / 012 / 015 + 8 digits */
export const EGYPT_PHONE_PATTERN = /^01[0125]\d{8}$/;

/**
 * Same rules as ASP.NET Identity in the backend
 * (RequiredLength 8 + RequireDigit, and the defaults RequireUppercase,
 *  RequireLowercase, RequireNonAlphanumeric): lower, upper, digit, symbol.
 * The 8-character minimum is checked with Validators.minLength(8).
 */
export const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).+$/;

/** OTP: exactly 6 digits (VerifyOtpDto: ^\d{6}$) */
export const OTP_PATTERN = /^\d{6}$/;

/** Optional Egyptian postal code: 5 digits */
export const ZIP_PATTERN = /^\d{5}$/;

/** Form-group validator: password and confirmPassword must be equal */
export const passwordsMatch: ValidatorFn = (
  group: AbstractControl,
): ValidationErrors | null => {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password && confirm && password !== confirm
    ? { passwordMismatch: true }
    : null;
};

/** The translated message for the FIRST error of a control (or null) */
export function errorMessage(
  control: AbstractControl | null,
  patternKey: TranslationKey = 'validation.required',
): { key: TranslationKey; params?: Record<string, number> } | null {
  if (!control || !control.errors || !(control.touched || control.dirty))
    return null;

  const e = control.errors;
  if (e['required']) return { key: 'validation.required' };
  if (e['email']) return { key: 'validation.email' };
  if (e['minlength'])
    return {
      key: 'validation.minLength',
      params: { n: e['minlength'].requiredLength },
    };
  if (e['pattern']) return { key: patternKey };
  return null;
}

/**
 * Only allow returning to a page of OUR site after login.
 * "/checkout" is fine; "https://evil.com", "//evil.com" or "/\\evil.com" are not (open-redirect attack).
 */
export function safeReturnUrl(url: string | null | undefined): string {
  return url &&
    url.startsWith('/') &&
    !url.startsWith('//') &&
    !url.startsWith('/\\')
    ? url
    : '/';
}
