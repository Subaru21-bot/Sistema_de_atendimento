import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'totem',
    pathMatch: 'full'
  },
  {
    path: 'totem',
    loadComponent: () =>
      import('./components/totem.component').then(m => m.TotemComponent)
  },
  {
    path: 'panel',
    loadComponent: () =>
      import('./components/panel.component').then(m => m.PanelComponent)
  },
  {
    path: 'attendant',
    loadComponent: () =>
      import('./components/attendant.component').then(m => m.AttendantComponent)
  },
  {
    path: 'reports',
    loadComponent: () =>
      import('./components/reports.component').then(m => m.ReportsComponent)
  }
];