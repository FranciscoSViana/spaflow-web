import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { AdminLayout } from './admin-layout/admin-layout';
import { PublicLayout } from './public-layout/public-layout';
import { PlatformLayout } from './platform-layout/platform-layout';
import { AuthLayout } from './auth-layout/auth-layout';
import { CustomerLayout } from './customer-layout/customer-layout';

import { SharedModule } from '../shared/shared-module';

@NgModule({
  declarations: [
    AdminLayout,
    PublicLayout,
    PlatformLayout,
    AuthLayout,
    CustomerLayout
  ],
  exports: [
    AdminLayout,
    PublicLayout,
    PlatformLayout,
    AuthLayout,
    CustomerLayout
  ],
  imports: [
    CommonModule,
    SharedModule
  ]
})
export class LayoutsModule { }
