import { NgModule } from '@angular/core';

import { CommonModule } from '@angular/common';

import { ReactiveFormsModule } from '@angular/forms';

import {
    RegistrationManagementComponent
} from './pages/registration-management/registration-management.component';

import {
    RegistrationManagementRoutingModule
} from './registration-management-routing-module';

@NgModule({

    declarations: [
        RegistrationManagementComponent
    ],

    imports: [
        CommonModule,
        ReactiveFormsModule,
        RegistrationManagementRoutingModule
    ]
})
export class RegistrationManagementModule { }
