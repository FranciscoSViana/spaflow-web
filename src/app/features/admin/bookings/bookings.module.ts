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
    BookingsRoutingModule
} from './bookings-routing.module';

import {
    BookingListComponent
} from './components/booking-list/booking-list.component';

import {
    BookingDetailsComponent
} from './components/booking-details/booking-details.component';

import {
    BookingStatusHistoryComponent
} from './components/booking-status-history/booking-status-history.component';

import {
    BookingCreateComponent
} from './components/booking-create/booking-create.component';

@NgModule({

    declarations: [

        BookingCreateComponent,

        BookingListComponent,

        BookingDetailsComponent,

        BookingStatusHistoryComponent
    ],

    imports: [

        CommonModule,

        ReactiveFormsModule,

        BookingsRoutingModule
    ]
})
export class BookingsModule { }
