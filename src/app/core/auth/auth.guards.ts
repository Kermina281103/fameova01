import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';

import { injectIsBrowser } from '../utils/platform';
import { AppRole } from './auth.model';
import { AuthService } from './auth.service';



/** Only signed-in users (optionally: only users with one of these roles) */
export function authGuard(...roles: AppRole[]): CanActivateFn {
  return (_route, state) => {
    if (!injectIsBrowser()) return true;

    const auth = inject(AuthService);
    const router = inject(Router);

    // Wait until we know if the saved session is still valid
    return auth.ready$.pipe(
      map(() => {
        if (!auth.isLoggedIn()) {
          return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
        }
        if (roles.length && !roles.some((r) => auth.hasRole(r))) {
          return router.createUrlTree(['/']);
        }
        return true;
      }),
    );
  };
}

/** Login / register pages: a signed-in user is sent to their account */
export const guestGuard: CanActivateFn = () => {
  if (!injectIsBrowser()) return true;

  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ready$.pipe(map(() => (auth.isLoggedIn() ? router.createUrlTree(['/account']) : true)));
};