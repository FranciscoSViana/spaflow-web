import { NgModule } from '@angular/core';

import {
  RouterModule,
  Routes
} from '@angular/router';

import {
  Dashboard
} from './dashboard/dashboard';

import {
  adminEntryGuard
} from '../../core/auth/guards/admin-entry.guard';

import {
  tenantPermissionGuard
} from '../../core/auth/guards/tenant-permission.guard';

import {
  TENANT_PERMISSIONS
} from '../../core/auth/constants/tenant-permissions.constants';

import {
  tenantPermissionData
} from '../../core/auth/policies/tenant-route-permission.policy';

export const ADMIN_ROUTES: Routes = [

  {
    path: '',
    pathMatch: 'full',
    canActivate: [adminEntryGuard],
    children: []
  },

  {
    path: 'dashboard',
    component: Dashboard,
    canActivate: [tenantPermissionGuard],
    data: tenantPermissionData(
      'ALL',
      TENANT_PERMISSIONS.DASHBOARD_OPERATIONAL_READ
    ),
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
    RouterModule.forChild(ADMIN_ROUTES)
  ],

  exports: [
    RouterModule
  ]
})
export class AdminRoutingModule { }
