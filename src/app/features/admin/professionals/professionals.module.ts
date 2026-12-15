import {
    NgModule
} from '@angular/core';

import {
    CommonModule
} from '@angular/common';

import {
    ReactiveFormsModule
} from '@angular/forms';

import {
    ProfessionalsRoutingModule
} from './professionals-routing.module';

import {
    ProfessionalListComponent
} from './components/professional-list/professional-list.component';

import {
    ProfessionalFormComponent
} from './components/professional-form/professional-form.component';

import {
    ProfessionalServicesComponent
} from './components/professional-services/professional-services.component';

@NgModule({

    declarations: [

        ProfessionalListComponent,

        ProfessionalFormComponent,

        ProfessionalServicesComponent
    ],

    imports: [

        CommonModule,

        ReactiveFormsModule,

        ProfessionalsRoutingModule
    ]
})
export class ProfessionalsModule { }
