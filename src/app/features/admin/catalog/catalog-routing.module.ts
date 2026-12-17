import { NgModule } from '@angular/core';

import {
    RouterModule,
    Routes
} from '@angular/router';

import {
    tenantPermissionGuard
} from '../../../core/auth/guards/tenant-permission.guard';

import {
    TENANT_PERMISSIONS
} from '../../../core/auth/constants/tenant-permissions.constants';

import {
    tenantPermissionData
} from '../../../core/auth/policies/tenant-route-permission.policy';

import {
    CategoryListComponent
} from './components/category-list/category-list.component';

import {
    CategoryFormComponent
} from './components/category-form/category-form.component';

import {
    ServiceListComponent
} from './components/service-list/service-list.component';

import {
    ServiceFormComponent
} from './components/service-form/service-form.component';

const READ = TENANT_PERMISSIONS.SERVICES_READ;

const MANAGE = TENANT_PERMISSIONS.SERVICES_MANAGE;

export const CATALOG_ROUTES: Routes = [

    {
        path: '',
        pathMatch: 'full',
        redirectTo: 'categories'
    },

    {
        path: 'categories',
        component: CategoryListComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData('ALL', READ),
        title: 'Categorias | SpaFlow'
    },

    {
        path: 'categories/new',
        component: CategoryFormComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData('ALL', READ, MANAGE),
        title: 'Nova categoria | SpaFlow'
    },

    {
        path: 'categories/:id/edit',
        component: CategoryFormComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData('ALL', READ, MANAGE),
        title: 'Editar categoria | SpaFlow'
    },

    {
        path: 'services',
        component: ServiceListComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData('ALL', READ),
        title: 'Serviços | SpaFlow'
    },

    {
        path: 'services/new',
        component: ServiceFormComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData('ALL', READ, MANAGE),
        title: 'Novo serviço | SpaFlow'
    },

    {
        path: 'services/:id/edit',
        component: ServiceFormComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData('ALL', READ, MANAGE),
        title: 'Editar serviço | SpaFlow'
    }
];

@NgModule({

    imports: [
        RouterModule.forChild(CATALOG_ROUTES)
    ],

    exports: [
        RouterModule
    ]
})
export class CatalogRoutingModule { }
