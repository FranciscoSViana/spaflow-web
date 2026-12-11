import { NgModule } from '@angular/core';

import {
  RouterModule,
  Routes
} from '@angular/router';

import { Login } from './login/login';

import {
  CustomerAccount
} from './customer-account/customer-account';

const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    component: Login,
    title: 'Entrar | SpaFlow'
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
export class AuthRoutingModule { }

export const customerAccountRoutes: Routes = [
  {
    path: 'register',
    component: CustomerAccount,
    data: {
      action: 'register'
    }
  },
  {
    path: 'verify-email',
    component: CustomerAccount,
    data: {
      action: 'verify-email'
    }
  },
  {
    path: 'resend-verification',
    component: CustomerAccount,
    data: {
      action: 'resend-verification'
    }
  },
  {
    path: 'forgot-password',
    component: CustomerAccount,
    data: {
      action: 'forgot-password'
    }
  },
  {
    path: 'reset-password',
    component: CustomerAccount,
    data: {
      action: 'reset-password'
    }
  }
];
