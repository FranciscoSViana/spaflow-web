import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { PublicRoutingModule } from './public-routing-module';
import { Home } from './home/home';
import { PublicBookingManagementComponent } from './booking-management/public-booking-management.component';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [Home, PublicBookingManagementComponent],
  imports: [CommonModule, PublicRoutingModule, SharedModule],
})
export class PublicModule {}
