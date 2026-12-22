import { NgModule } from '@angular/core';

import {
    RouterModule,
    Routes
} from '@angular/router';

import {
    roleGuard
} from '../../core/auth/guards/role-guard';

import {
    RegistrationManagementComponent
} from './pages/registration-management/registration-management.component';

const routes: Routes = [

    {
        path: '',
        pathMatch: 'full',
        component: RegistrationManagementComponent,
        canActivate: [roleGuard],
        data: {

            context: 'PLATFORM',

            authenticationContext: 'PLATFORM',

            roles: ['PLATFORM_OWNER']
        },
        title: 'Solicitações de cadastro | SpaFlow'
    }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class RegistrationManagementRoutingModule { }
