import { NgModule } from '@angular/core';

import {
    RouterModule,
    Routes
} from '@angular/router';

import {
    RegistrationComponent
} from './pages/registration/registration.component';

const routes: Routes = [

    {
        path: '',
        pathMatch: 'full',
        component: RegistrationComponent,
        data: { mode: 'REGISTER' },
        title: 'Cadastre seu estabelecimento | SpaFlow'
    },

    {
        path: 'confirmacao',
        component: RegistrationComponent,
        data: { mode: 'VERIFY' },
        title: 'Confirmação de e-mail | SpaFlow'
    },

    {
        path: 'reenvio',
        component: RegistrationComponent,
        data: { mode: 'RESEND' },
        title: 'Reenviar confirmação | SpaFlow'
    },

    {
        path: 'ativacao',
        component: RegistrationComponent,
        data: { mode: 'ACTIVATE' },
        title: 'Ativação de conta | SpaFlow'
    }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class OnboardingRoutingModule { }
