import {
    NgModule
} from '@angular/core';

import {
    SharedModule
} from '../../../shared/shared-module';

import {
    TenantAccessRoutingModule
} from './tenant-access-routing-module';

import {
    TenantAccessOverviewComponent
} from './components/tenant-access-overview/tenant-access-overview.component';

import {
    TenantUserListComponent
} from './components/tenant-user-list/tenant-user-list.component';

import {
    TenantRoleListComponent
} from './components/tenant-role-list/tenant-role-list.component';

import {
    TenantPermissionListComponent
} from './components/tenant-permission-list/tenant-permission-list.component';

@NgModule({

    declarations: [

        TenantAccessOverviewComponent,

        TenantUserListComponent,

        TenantRoleListComponent,

        TenantPermissionListComponent
    ],

    imports: [

        SharedModule,

        TenantAccessRoutingModule
    ]
})
export class TenantAccessModule { }
