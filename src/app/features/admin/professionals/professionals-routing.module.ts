import {
    NgModule
} from '@angular/core';

import {
    RouterModule,
    Routes
} from '@angular/router';

import {
    ProfessionalListComponent
} from './components/professional-list/professional-list.component';

import {
    ProfessionalFormComponent
} from './components/professional-form/professional-form.component';

import {
    ProfessionalServicesComponent
} from './components/professional-services/professional-services.component';

const routes: Routes = [

    {
        path: '',
        pathMatch: 'full',
        component: ProfessionalListComponent,
        title: 'Profissionais | SpaFlow'
    },

    {
        path: 'new',
        component: ProfessionalFormComponent,
        title: 'Novo profissional | SpaFlow'
    },

    {
        path: ':id/edit',
        component: ProfessionalFormComponent,
        title: 'Editar profissional | SpaFlow'
    },

    {
        path: ':id/services',
        component: ProfessionalServicesComponent,
        title: 'Especialidades | SpaFlow'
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
export class ProfessionalsRoutingModule { }
