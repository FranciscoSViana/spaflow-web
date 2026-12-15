import { NgModule } from '@angular/core';

import { CommonModule } from '@angular/common';

import {
    ReactiveFormsModule
} from '@angular/forms';

import {
    AvailabilityRoutingModule
} from './availability-routing.module';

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

@NgModule({

    declarations: [

        AvailabilityOverviewComponent,

        WeeklyHoursListComponent,

        WeeklyHoursFormComponent,

        TimeBlockListComponent,

        TimeBlockFormComponent,

        AvailableSlotsComponent
    ],

    imports: [

        CommonModule,

        ReactiveFormsModule,

        AvailabilityRoutingModule
    ]
})
export class AvailabilityModule { }
