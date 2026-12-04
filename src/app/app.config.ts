import { ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';

import { routes } from './app.routes';
import { apiErrorInterceptor } from './core/http/api-error.intercepotr';
import { authInterceptor } from './core/auth/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(
      routes,
      // route params (like :id) can be read with input() in page components
      withComponentInputBinding(),
      // scroll to top on every navigation, and support #anchors
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
    ),

    // HttpClient for the whole app (fetch works in the browser AND on the SSR server).
    // Order matters: a request goes auth -> apiError -> server,
    // the response comes back apiError -> auth (so auth sees ApiError objects).
    provideHttpClient(withFetch(), withInterceptors([authInterceptor, apiErrorInterceptor])),

    // SSR: reuse the server-rendered HTML instead of rebuilding the page
    provideClientHydration(withNoIncrementalHydration()),
  ],
};