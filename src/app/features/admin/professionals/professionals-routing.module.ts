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
    ProfessionalListComponent
} from './components/professional-list/professional-list.component';

import {
    ProfessionalFormComponent
} from './components/professional-form/professional-form.component';

import {
    ProfessionalServicesComponent
} from './components/professional-services/professional-services.component';

const READ = TENANT_PERMISSIONS.PROFESSIONALS_READ;

const MANAGE = TENANT_PERMISSIONS.PROFESSIONALS_MANAGE;

const SERVICES_READ = TENANT_PERMISSIONS.SERVICES_READ;

export const PROFESSIONALS_ROUTES: Routes = [

    {
        path: '',
        pathMatch: 'full',
        component: ProfessionalListComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData('ALL', READ),
        title: 'Profissionais | SpaFlow'
    },

    {
        path: 'new',
        component: ProfessionalFormComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData('ALL', READ, MANAGE),
        title: 'Novo profissional | SpaFlow'
    },

    {
        path: ':id/edit',
        component: ProfessionalFormComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData('ALL', READ, MANAGE),
        title: 'Editar profissional | SpaFlow'
    },

    {
        path: ':id/services',
        component: ProfessionalServicesComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData(
            'ALL',
            READ,
            MANAGE,
            SERVICES_READ
        ),
        title: 'Especialidades | SpaFlow'
    }
];

@NgModule({

    imports: [
        RouterModule.forChild(PROFESSIONALS_ROUTES)
    ],

    exports: [
        RouterModule
    ]
})
export class ProfessionalsRoutingModule { }
