import {
    NgModule
} from '@angular/core';

import {
    RouterModule,
    Routes
} from '@angular/router';

import {
    accessPendingOperationGuard
} from '../guards/access-pending-operation.guard';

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

const routes: Routes = [

    {
        path: '',

        pathMatch: 'full',

        component: TenantAccessOverviewComponent,

        title: 'Gestão de acessos do estabelecimento | SpaFlow'
    },

    {
        path: 'users',

        component: TenantUserListComponent,

        canDeactivate: [
            accessPendingOperationGuard
        ],

        title: 'Usuários do estabelecimento | SpaFlow'
    },

    {
        path: 'roles',

        component: TenantRoleListComponent,

        canDeactivate: [
            accessPendingOperationGuard
        ],

        title: 'Papéis do estabelecimento | SpaFlow'
    },

    {
        path: 'permissions',

        component: TenantPermissionListComponent,

        title: 'Permissões do estabelecimento | SpaFlow'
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
export class TenantAccessRoutingModule { }
