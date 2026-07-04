import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./login/login').then(m => m.LoginComponent),
  },
  {
    path: 'tabs',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./tabs/tab/tab.component').then(m => m.TabsComponent),  
    children: [
      {
        path: 'inicio',
        loadComponent: () =>
          import('./home/home.page').then(m => m.HomePage),
      },
      {
        path: 'gastos',
        loadComponent: () =>
          import('./pages/page-gastos/page-gastos.component')
            .then(m => m.PageGastosComponent),
      },
      {
        path: 'escanear',
        loadComponent: () =>
          import('./pages/page-escaner/page-escaner.component')
            .then(m => m.PageEscanerComponent),
      },
      {
        path: 'resumen',
        loadComponent: () =>
          import('./pages/page-resumen/page-resumen.component')
            .then(m => m.PageResumenComponent),
      },
      {
        path: '',
        redirectTo: 'inicio',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
