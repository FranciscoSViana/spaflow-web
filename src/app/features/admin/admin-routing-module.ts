import { NgModule } from '@angular/core';

import {
  RouterModule,
  Routes
} from '@angular/router';

import { Dashboard } from './dashboard/dashboard';

const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'dashboard'
  },
  {
    path: 'dashboard',
    component: Dashboard,
    title: 'Dashboard | SpaFlow'
  },
  {
    path: 'catalog',
    loadChildren: () =>
      import('./catalog/catalog.module')
        .then(module => module.CatalogModule)
  },
  {
    path: 'professionals',
    loadChildren: () =>
      import('./professionals/professionals.module')
        .then(module => module.ProfessionalsModule)
  },
  {
    path: 'availability',
    loadChildren: () =>
      import('./availability/availability.module')
        .then(module => module.AvailabilityModule)
  }
];

@NgModule({
  imports: [
    RouterModule.forChild(routes)
  ],

  exports: [
    RouterModule
  ]
})
export class AdminRoutingModule { }
