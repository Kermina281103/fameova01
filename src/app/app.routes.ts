import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth/auth.guards';
import { AppRoles } from './core/auth/auth.model';
import { StorefrontLayout } from './layout/storefront-layout/storefront-layout.component';

export const routes: Routes = [
  // ===== Admin area: its own layout, its own lazy routes, Admin role only =====
  // (must come BEFORE the store: the store's '**' would catch /admin otherwise)
  {
    path: 'admin',
    canActivate: [authGuard(AppRoles.Admin)],
    loadComponent: () => import('./features/admin/admin-layout/admin-layout.component').then((m) => m.AdminLayout),
    loadChildren: () => import('./features/admin/admin-routes').then((m) => m.ADMIN_ROUTES),
  },

  // ===== Store: header + page + footer =====
  {
    path: '',
    component: StorefrontLayout,
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Famenova',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'products',
        title: 'Famenova | Products',
        loadComponent: () =>
          import('./features/products/product-list/product-list.component').then((m) => m.ProductList),
      },
      {
        path: 'products/:id',
        title: 'Famenova | Product',
        loadComponent: () =>
          import('./features/products/product-details/product-details.component').then((m) => m.ProductDetails),
      },

      // ----- Customer only (the backend cart & orders need the "Customer" role) -----
      {
        path: 'cart',
        title: 'Famenova | Cart',
        canActivate: [authGuard(AppRoles.Customer)],
        loadComponent: () => import('./features/cart/cart.component').then((m) => m.Cart),
      },
      {
        path: 'checkout',
        title: 'Famenova | Checkout',
        canActivate: [authGuard(AppRoles.Customer)],
        loadComponent: () => import('./features/checkout/checkout.component').then((m) => m.Checkout),
      },
      {
        path: 'payment-result',
        title: 'Famenova | Payment',
        canActivate: [authGuard(AppRoles.Customer)],
        loadComponent: () =>
          import('./features/payment-result/payment-result.component').then((m) => m.PaymentResult),
      },
      {
        path: 'orders',
        title: 'Famenova | My orders',
        canActivate: [authGuard(AppRoles.Customer)],
        loadComponent: () => import('./features/order/order-list.component').then((m) => m.OrderList),
      },
      {
        path: 'orders/:id',
        title: 'Famenova | Order',
        canActivate: [authGuard(AppRoles.Customer)],
        loadComponent: () =>
          import('./features/order/order-details/order-details.component').then((m) => m.OrderDetails),
      },

      {
        path: 'prescriptions',
        title: 'Famenova | My prescriptions',
        canActivate: [authGuard(AppRoles.Customer)],
        loadComponent: () =>
          import('./features/prescriptions/prescription-list.component').then((m) => m.PrescriptionList),
      },
      {
        path: 'prescriptions/new',
        title: 'Famenova | Upload a prescription',
        canActivate: [authGuard(AppRoles.Customer)],
        loadComponent: () =>
          import('./features/prescriptions/prescription-new.component').then((m) => m.PrescriptionNew),
      },
      {
        path: 'prescriptions/:id',
        title: 'Famenova | Prescription',
        canActivate: [authGuard(AppRoles.Customer)],
        loadComponent: () =>
          import('./features/prescriptions/prescription-details.component').then((m) => m.PrescriptionDetails),
      },

      // ----- Everyone: reading comfort (text size, contrast, motion, language) -----
      {
        path: 'settings/display',
        title: 'Famenova | Display settings',
        loadComponent: () => import('./features/settings/display-settings.component').then((m) => m.DisplaySettings),
      },

      // ----- Any signed-in user -----
      {
        path: 'account',
        title: 'Famenova | My account',
        canActivate: [authGuard()],
        loadComponent: () => import('./features/account/account.component').then((m) => m.Account),
      },

      // ----- Guests only (signed-in users are sent to /account) -----
      {
        path: 'login',
        title: 'Famenova | Sign in',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/login/login.component').then((m) => m.Login),
      },
      {
        path: 'register',
        title: 'Famenova | Create account',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/register/register.component').then((m) => m.Register),
      },
      {
        path: 'verify-email',
        title: 'Famenova | Verify email',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/verify-email/verify-email.component').then((m) => m.VerifyEmail),
      },
      {
        path: 'forgot-password',
        title: 'Famenova | Forgot password',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/forget-password/forget-password.component').then((m) => m.ForgotPassword),
      },

      // Must stay LAST: any unknown URL
      {
        path: '**',
        title: 'Famenova | 404',
        loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
      },
    ],
  },
];