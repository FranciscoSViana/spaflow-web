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
    path: 'website',

    canActivate: [tenantPermissionGuard],

    data: {
      ...tenantPermissionData(
        'ALL',
        'tenant.settings.read'
      ),
      websiteScope: 'TENANT'
    },

    loadChildren: () =>
      import('../website/website-editor-module')
        .then(module => module.WebsiteEditorModule)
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
  },

  {
    path: 'customers',
    loadChildren: () =>
      import('./customers/customers.module')
        .then(module => module.CustomersModule)
  },

  {
    path: 'bookings',
    loadChildren: () =>
      import('./bookings/bookings.module')
        .then(module => module.BookingsModule)
  },
  {
    path: 'financial',
    canActivate: [tenantPermissionGuard],
    data: tenantPermissionData('ALL', TENANT_PERMISSIONS.FINANCE_READ),
    loadChildren: () => import('./financial/financial.module').then(module => module.FinancialModule)
  },
  {
    path: 'reports',
    loadChildren: () => import('./reports/reports.module').then(module => module.ReportsModule)
  },
  {
    path: 'notifications',
    loadChildren: () => import('./notifications/notifications.module').then(module => module.NotificationsModule)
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
