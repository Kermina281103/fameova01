import { FormControl, FormGroup } from '@angular/forms';
import { PASSWORD_PATTERN, passwordsMatch, safeReturnUrl } from './validation';

describe('safeReturnUrl (open-redirect protection)', () => {
  it('keeps paths of our own site', () => {
    expect(safeReturnUrl('/checkout')).toBe('/checkout');
    expect(safeReturnUrl('/products/1?x=2')).toBe('/products/1?x=2');
  });

  it('refuses other sites and empty values', () => {
    for (const bad of ['https://evil.com', '//evil.com', '/\\evil.com', 'evil.com', '', null, undefined]) {
      expect(safeReturnUrl(bad)).withContext(String(bad)).toBe('/');
    }
  });
});

describe('PASSWORD_PATTERN (same rules as ASP.NET Identity)', () => {
  it('needs lower, upper, digit and symbol', () => {
    expect(PASSWORD_PATTERN.test('Passw0rd!')).toBeTrue();
    expect(PASSWORD_PATTERN.test('Passw0rd')).withContext('no symbol').toBeFalse();
    expect(PASSWORD_PATTERN.test('passw0rd!')).withContext('no upper').toBeFalse();
    expect(PASSWORD_PATTERN.test('Password!')).withContext('no digit').toBeFalse();
  });
});

describe('passwordsMatch', () => {
  const group = (a: string, b: string) =>
    new FormGroup({ password: new FormControl(a), confirmPassword: new FormControl(b) }, { validators: passwordsMatch });

  it('is valid when both are equal', () => {
    expect(group('Abc12345!', 'Abc12345!').hasError('passwordMismatch')).toBeFalse();
  });

  it('reports a mismatch', () => {
    expect(group('Abc12345!', 'Abc12345?').hasError('passwordMismatch')).toBeTrue();
  });
});