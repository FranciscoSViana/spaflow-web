import { NgModule } from '@angular/core';

import {
  RouterModule,
  Routes
} from '@angular/router';

import { roleGuard } from './core/auth/guards/role-guard';

import {
  CONTEXT_ROLES
} from './core/auth/models/auth';

import { AdminLayout } from './layouts/admin-layout/admin-layout';
import { AuthLayout } from './layouts/auth-layout/auth-layout';
import { PlatformLayout } from './layouts/platform-layout/platform-layout';
import { PublicLayout } from './layouts/public-layout/public-layout';
import { CustomerLayout } from './layouts/customer-layout/customer-layout';

const loadAuth = () =>
  import('./features/auth/auth-module')
    .then(module => module.AuthModule);

const routes: Routes = [


  {
    path: 'auth/login',
    pathMatch: 'full',
    redirectTo: 'admin/login'
  },

  {
    path: 'admin/login',
    component: AuthLayout,
    data: {
      context: 'TENANT'
    },
    loadChildren: loadAuth
  },

  {
    path: 'platform/login',
    component: AuthLayout,
    data: {
      context: 'PLATFORM'
    },
    loadChildren: loadAuth
  },

  {
    path: 'spa/:slug/login',
    component: AuthLayout,
    data: {
      context: 'CUSTOMER'
    },
    loadChildren: loadAuth
  },

  {
    path: 'customer',
    component: AuthLayout,
    data: {
      context: 'CUSTOMER'
    },
    loadChildren: () =>
      import(
        './features/auth/customer-account-routing-module'
      ).then(
        module => module.CustomerAccountRoutingModule
      )
  },

  {
    path: 'admin',
    component: AdminLayout,

    canActivate: [
      roleGuard
    ],

    canActivateChild: [
      roleGuard
    ],

    data: {
      context: 'TENANT',
      roles: CONTEXT_ROLES.TENANT
    },

    loadChildren: () =>
      import('./features/admin/admin-module')
        .then(module => module.AdminModule)
  },

  {
    path: 'platform',
    component: PlatformLayout,

    canActivate: [
      roleGuard
    ],

    canActivateChild: [
      roleGuard
    ],

    data: {
      context: 'PLATFORM',
      roles: CONTEXT_ROLES.PLATFORM
    },

    loadChildren: () =>
      import('./features/platform/platform-module')
        .then(module => module.PlatformModule)
  },

  {
    path: 'customer',
    component: CustomerLayout,

    canActivate: [
      roleGuard
    ],

    canActivateChild: [
      roleGuard
    ],

    data: {
      context: 'CUSTOMER',
      roles: CONTEXT_ROLES.CUSTOMER
    },

    loadChildren: () =>
      import('./features/customer/customer-module')
        .then(module => module.CustomerModule)
  },

  {
    path: 'spa/:slug',
    component: PublicLayout,

    loadChildren: () =>
      import('./features/public/public-module')
        .then(module => module.PublicModule)
  },

  {
    path: 'errors',
    loadChildren: () =>
      import('./features/errors/errors-module')
        .then(module => module.ErrorsModule)
  },

  {
    path: '403',
    pathMatch: 'full',
    redirectTo: 'errors/403'
  },

  {
    path: '404',
    pathMatch: 'full',
    redirectTo: 'errors/404'
  },

  {
    path: '',

    loadChildren: () =>
      import('./features/website/website-module')
        .then(module => module.WebsiteModule)
  },

  {
    path: '**',
    redirectTo: 'errors/404'
  }
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      scrollPositionRestoration: 'enabled',
      anchorScrolling: 'enabled',
      paramsInheritanceStrategy: 'always'
    })
  ],
  exports: [
    RouterModule
  ]
})
export class AppRoutingModule { }
