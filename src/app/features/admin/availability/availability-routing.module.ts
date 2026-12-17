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
    AvailabilityOverviewComponent
} from './components/availability-overview/availability-overview.component';

import {
    WeeklyHoursListComponent
} from './components/weekly-hours-list/weekly-hours-list.component';

import {
    WeeklyHoursFormComponent
} from './components/weekly-hours-form/weekly-hours-form.component';

import {
    TimeBlockListComponent
} from './components/time-block-list/time-block-list.component';

import {
    TimeBlockFormComponent
} from './components/time-block-form/time-block-form.component';

import {
    AvailableSlotsComponent
} from './components/available-slots/available-slots.component';

const READ = TENANT_PERMISSIONS.AVAILABILITY_READ;

const MANAGE = TENANT_PERMISSIONS.AVAILABILITY_MANAGE;

const PROFESSIONALS_READ =
    TENANT_PERMISSIONS.PROFESSIONALS_READ;

export const AVAILABILITY_ROUTES: Routes = [

    {
        path: '',
        pathMatch: 'full',
        component: AvailabilityOverviewComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData('ALL', READ),
        title: 'Disponibilidade | SpaFlow'
    },

    {
        path: 'weekly-hours',
        pathMatch: 'full',
        component: WeeklyHoursListComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData(
            'ALL',
            READ,
            PROFESSIONALS_READ
        ),
        title: 'Horários semanais | SpaFlow'
    },

    {
        path: 'weekly-hours/new',
        component: WeeklyHoursFormComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData(
            'ALL',
            READ,
            MANAGE,
            PROFESSIONALS_READ
        ),
        title: 'Novo horário semanal | SpaFlow'
    },

    {
        path: 'weekly-hours/:id/edit',
        component: WeeklyHoursFormComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData(
            'ALL',
            READ,
            MANAGE,
            PROFESSIONALS_READ
        ),
        title: 'Editar horário semanal | SpaFlow'
    },

    {
        path: 'blocks',
        pathMatch: 'full',
        component: TimeBlockListComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData(
            'ALL',
            READ,
            PROFESSIONALS_READ
        ),
        title: 'Bloqueios de agenda | SpaFlow'
    },

    {
        path: 'blocks/new',
        component: TimeBlockFormComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData(
            'ALL',
            READ,
            MANAGE,
            PROFESSIONALS_READ
        ),
        title: 'Novo bloqueio | SpaFlow'
    },

    {
        path: 'blocks/:id/edit',
        component: TimeBlockFormComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData(
            'ALL',
            READ,
            MANAGE,
            PROFESSIONALS_READ
        ),
        title: 'Editar bloqueio | SpaFlow'
    },

    {
        path: 'slots',
        component: AvailableSlotsComponent,
        canActivate: [tenantPermissionGuard],
        data: tenantPermissionData(
            'ALL',
            READ,
            PROFESSIONALS_READ
        ),
        title: 'Horários disponíveis | SpaFlow'
    }
];

@NgModule({

    imports: [
        RouterModule.forChild(AVAILABILITY_ROUTES)
    ],

    exports: [
        RouterModule
    ]
})
export class AvailabilityRoutingModule { }
