import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { AuthRoutingModule } from './auth-routing-module';
import { Login } from './login/login';

import {
  CustomerAccount
} from './customer-account/customer-account';

import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [
    Login,
    CustomerAccount
  ],
  imports: [
    CommonModule,
    AuthRoutingModule,
    SharedModule
  ]
})
export class AuthModule { }
