import { NgModule } from '@angular/core';

import {
  RouterModule,
  Routes
} from '@angular/router';

import {
  roleGuard
} from '../../core/auth/guards/role-guard';

import {
  accessPendingOperationGuard
} from '../access/guards/access-pending-operation.guard';

import {
  Overview
} from './overview/overview';

import {
  TenantList
} from './tenants/tenant-list/tenant-list';

import {
  TenantDetail
} from './tenants/tenant-detail/tenant-detail';

import {
  TenantCreate
} from './tenants/tenant-create/tenant-create';

import {
  TenantSettings
} from './tenants/tenant-settings/tenant-settings';

import {
  TenantBookingPolicy
} from './tenants/tenant-booking-policy/tenant-booking-policy';

import {
  TenantDomains
} from './tenants/tenant-domains/tenant-domains';

import {
  AccessOverviewComponent
} from './access/access-overview/access-overview.component';

import {
  PlatformUserListComponent
} from './access/platform-user-list/platform-user-list.component';

import {
  PlatformRoleListComponent
} from './access/platform-role-list/platform-role-list.component';

import {
  PlatformPermissionListComponent
} from './access/platform-permission-list/platform-permission-list.component';

import {
  PlatformSupportGrantListComponent
} from './access/platform-support-grant-list/platform-support-grant-list.component';

import {
  PlatformAuditComponent
} from './monitoring/components/platform-audit/platform-audit.component';

const routes: Routes = [

  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'overview'
  },

  {
    path: 'overview',
    component: Overview,
    title: 'Plataforma | SpaFlow'
  },

  {
    path: 'website',

    canActivate: [roleGuard],

    data: {
      context: 'PLATFORM',
      authenticationContext: 'PLATFORM',
      roles: ['PLATFORM_OWNER'],
      websiteScope: 'PLATFORM'
    },

    loadChildren: () =>
      import('../website/website-editor-module')
        .then(module => module.WebsiteEditorModule)
  },

  {
    path: 'registrations',

    canActivate: [roleGuard],

    data: {
      context: 'PLATFORM',
      authenticationContext: 'PLATFORM',
      roles: ['PLATFORM_OWNER']
    },

    loadChildren: () =>
      import('../onboarding/registration-management-module')
        .then(module => module.RegistrationManagementModule)
  },

  {
    path: 'audit',
    component: PlatformAuditComponent,

    canActivate: [
      roleGuard
    ],

    data: {

      context: 'PLATFORM',

      authenticationContext: 'PLATFORM',

      roles: ['PLATFORM_OWNER']
    },

    title: 'Auditoria global | SpaFlow'
  },

  {
    path: 'access',

    canActivate: [
      roleGuard
    ],

    canActivateChild: [
      roleGuard
    ],

    data: {

      context: 'PLATFORM',

      roles: ['PLATFORM_OWNER']
    },

    children: [

      {
        path: '',
        pathMatch: 'full',
        component: AccessOverviewComponent,
        title: 'Gestão de acessos | SpaFlow'
      },

      {
        path: 'users',
        component: PlatformUserListComponent,
        title: 'Usuários globais | SpaFlow'
      },

      {
        path: 'roles',
        component: PlatformRoleListComponent,
        title: 'Papéis globais | SpaFlow'
      },

      {
        path: 'permissions',
        component: PlatformPermissionListComponent,
        title: 'Permissões globais | SpaFlow'
      },

      {
        path: 'support-grants',
        component: PlatformSupportGrantListComponent,

        canDeactivate: [
          accessPendingOperationGuard
        ],

        title: 'Acessos de suporte | SpaFlow'
      }
    ]
  },

  {
    path: 'tenants',
    component: TenantList,
    title: 'Estabelecimentos | SpaFlow'
  },

  {
    path: 'tenants/new',
    component: TenantCreate,
    title: 'Novo estabelecimento | SpaFlow'
  },

  {
    path: 'tenants/:tenantId/settings',
    component: TenantSettings,
    title: 'Configurações do estabelecimento | SpaFlow'
  },

  {
    path: 'tenants/:tenantId/booking-policy',
    component: TenantBookingPolicy,
    title: 'Política de agendamento | SpaFlow'
  },

  {
    path: 'tenants/:tenantId/domains',
    component: TenantDomains,
    title: 'Domínios personalizados | SpaFlow'
  },

  {
    path: 'tenants/:tenantId/access',

    canActivate: [
      roleGuard
    ],

    canActivateChild: [
      roleGuard
    ],

    runGuardsAndResolvers: 'always',

    data: {

      context: 'PLATFORM',

      authenticationContext: 'PLATFORM',

      roles: ['PLATFORM_OWNER']
    },

    loadChildren: () =>

      import(
        '../access/tenant-access/tenant-access-module'
      ).then(
        module => module.TenantAccessModule
      )
  },

  {
    path: 'tenants/:tenantId',
    component: TenantDetail,
    title: 'Detalhes do estabelecimento | SpaFlow'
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
export class PlatformRoutingModule { }
