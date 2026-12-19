import {
    BookingCreateComponent
} from './components/booking-create/booking-create.component';

import {
    BOOKING_CREATION_PERMISSIONS
} from './constants/booking-creation-permissions.constants';

import {
    NgModule
} from '@angular/core';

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
    BookingListComponent
} from './components/booking-list/booking-list.component';

import {
    BookingDetailsComponent
} from './components/booking-details/booking-details.component';

export const BOOKINGS_ROUTES: Routes = [

    {

        path: '',

        pathMatch: 'full',

        component: BookingListComponent,

        canActivate: [
            tenantPermissionGuard
        ],

        data: {

            context: 'TENANT',

            ...tenantPermissionData(
                'ALL',
                TENANT_PERMISSIONS.BOOKINGS_READ
            )
        },

        title: 'Agendamentos | SpaFlow'
    },

    {

        path: 'new',

        component: BookingCreateComponent,

        canActivate: [tenantPermissionGuard],

        data: {

            context: 'TENANT',

            ...tenantPermissionData(
                'ALL',
                ...BOOKING_CREATION_PERMISSIONS
            )
        }
    },

    {
        path: ':id',

        component: BookingDetailsComponent,

        canActivate: [
            tenantPermissionGuard
        ],

        data: {

            context: 'TENANT',

            ...tenantPermissionData(
                'ALL',
                TENANT_PERMISSIONS.BOOKINGS_READ
            )
        },

        title: 'Detalhes do agendamento | SpaFlow'
    }
];

@NgModule({

    imports: [
        RouterModule.forChild(BOOKINGS_ROUTES)
    ],

    exports: [
        RouterModule
    ]
})
export class BookingsRoutingModule { }
