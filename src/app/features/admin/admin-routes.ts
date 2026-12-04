import { Routes } from '@angular/router';

/**
 * Children of /admin (loaded only when an admin opens the area: its own lazy chunk).
 * The guard and the AdminLayout are on the parent route in app.routes.ts.
 */
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Famenova Admin',
    loadComponent: () => import('./dashboard/dashboard.component').then((m) => m.Dashboard),
  },
  {
    path: 'categories',
    title: 'Famenova Admin | Categories',
    loadComponent: () => import('./categories/category-list.component').then((m) => m.CategoryList),
  },
  {
    path: 'categories/create',
    title: 'Famenova Admin | New category',
    loadComponent: () => import('./categories/category-page.component').then((m) => m.CategoryPage),
  },
  {
    path: 'categories/edit/:id',
    title: 'Famenova Admin | Edit category',
    loadComponent: () => import('./categories/category-page.component').then((m) => m.CategoryPage),
  },
  {
    path: 'products',
    title: 'Famenova Admin | Products',
    loadComponent: () => import('./products/product-list.component').then((m) => m.ProductList),
  },
  {
    path: 'products/new',
    title: 'Famenova Admin | New product',
    loadComponent: () => import('./products/product-form.component').then((m) => m.ProductForm),
  },
  {
    path: 'products/:id/edit',
    title: 'Famenova Admin | Edit product',
    loadComponent: () => import('./products/product-form.component').then((m) => m.ProductForm),
  },
  {
    path: 'medicines',
    title: 'Famenova Admin | Medicines',
    loadComponent: () => import('./medicines/medicine-list.component').then((m) => m.MedicineList),
  },
  {
    path: 'medicines/new',
    title: 'Famenova Admin | New medicine',
    loadComponent: () => import('./medicines/medicine-form.component').then((m) => m.MedicineForm),
  },
  {
    path: 'medicines/:id',
    title: 'Famenova Admin | Medicine',
    loadComponent: () => import('./medicines/medicine-details.component').then((m) => m.MedicineDetails),
  },
  {
    path: 'medicines/:id/batches/create',
    title: 'Famenova Admin | New batch',
    loadComponent: () => import('./medicines/batch-form.component').then((m) => m.BatchForm),
  },
  {
    path: 'medicines/:id/batches/edit/:batchId',
    title: 'Famenova Admin | Edit batch',
    loadComponent: () => import('./medicines/batch-form.component').then((m) => m.BatchForm),
  },
  {
    path: 'medicines/:id/edit',
    title: 'Famenova Admin | Edit medicine',
    loadComponent: () => import('./medicines/medicine-form.component').then((m) => m.MedicineForm),
  },
  {
    path: 'prescriptions',
    title: 'Famenova Admin | Prescriptions',
    loadComponent: () => import('./prescriptions/admin-prescription-list.component').then((m) => m.AdminPrescriptionList),
  },
  {
    path: 'prescriptions/:id',
    title: 'Famenova Admin | Prescription',
    loadComponent: () => import('./prescriptions/admin-prescription-details.component').then((m) => m.AdminPrescriptionDetails),
  },
  {
    path: 'orders',
    title: 'Famenova Admin | Orders',
    loadComponent: () => import('./orders/admin-order-list.component').then((m) => m.AdminOrderList),
  },
  {
    path: 'orders/:id',
    title: 'Famenova Admin | Order',
    loadComponent: () => import('./orders/admin-order-details.component').then((m) => m.AdminOrderDetails),
  },
  { path: '**', redirectTo: '' },
];