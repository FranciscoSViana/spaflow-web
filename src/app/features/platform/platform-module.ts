import { PlatformRecordPickerComponent } from './access/components/platform-record-picker/platform-record-picker.component';
import { NgModule } from '@angular/core';

import { CommonModule } from '@angular/common';

import { ReactiveFormsModule } from '@angular/forms';

import {
  PlatformRoutingModule
} from './platform-routing-module';

import {
  SharedModule
} from '../../shared/shared-module';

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
  PlatformTenantSummaryComponent
} from './monitoring/components/platform-tenant-summary/platform-tenant-summary.component';

import {
  PlatformAuditComponent
} from './monitoring/components/platform-audit/platform-audit.component';

@NgModule({

  declarations: [

    Overview,

    TenantList,

    TenantDetail,

    TenantCreate,

    TenantSettings,

    TenantBookingPolicy,

    TenantDomains,

    AccessOverviewComponent,

    PlatformUserListComponent,

    PlatformRoleListComponent,

    PlatformPermissionListComponent,

    PlatformSupportGrantListComponent,
    PlatformRecordPickerComponent,

    PlatformTenantSummaryComponent,

    PlatformAuditComponent
  ],

  imports: [

    CommonModule,

    ReactiveFormsModule,

    PlatformRoutingModule,

    SharedModule
  ]
})
export class PlatformModule { }
