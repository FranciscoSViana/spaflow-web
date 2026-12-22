import { NgModule } from '@angular/core';

import { CommonModule } from '@angular/common';

import { ReactiveFormsModule } from '@angular/forms';

import {
    RegistrationComponent
} from './pages/registration/registration.component';

import {
    OnboardingRoutingModule
} from './onboarding-routing-module';

@NgModule({

    declarations: [
        RegistrationComponent
    ],

    imports: [
        CommonModule,
        ReactiveFormsModule,
        OnboardingRoutingModule
    ]
})
export class OnboardingModule { }
