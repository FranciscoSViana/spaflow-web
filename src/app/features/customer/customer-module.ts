import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { CustomerRoutingModule } from './customer-routing-module';

import { Dashboard } from './dashboard/dashboard';
import { CustomerBookingComponent } from './booking/customer-booking.component';

import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [
    Dashboard,
    CustomerBookingComponent
  ],
  imports: [
    CommonModule,
    CustomerRoutingModule,
    SharedModule
  ]
})
export class CustomerModule { }
