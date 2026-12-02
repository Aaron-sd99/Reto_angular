import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'products' },
  { path: 'products', title: 'Productos financieros', loadComponent: () => import('./products/list/product-list.component').then(m => m.ProductListComponent) },
  { path: 'products/new', title: 'Registrar producto', loadComponent: () => import('./products/form/product-form.component').then(m => m.ProductFormComponent) },
  { path: 'products/:id/edit', title: 'Editar producto', loadComponent: () => import('./products/form/product-form.component').then(m => m.ProductFormComponent) },
  { path: '**', redirectTo: 'products' }
];
