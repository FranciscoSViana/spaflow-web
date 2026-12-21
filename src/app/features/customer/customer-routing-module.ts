import { NgModule } from '@angular/core';

import {
  RouterModule,
  Routes
} from '@angular/router';

import { Dashboard } from './dashboard/dashboard';
import { CustomerBookingComponent } from './booking/customer-booking.component';
import { pendingCustomerBookingGuard } from './guards/customer-booking-pending.guard';

const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'dashboard'
  },
  {
    path: 'dashboard',
    component: Dashboard,
    title: 'Minha conta | SpaFlow'
  },
  {
    path: 'agendar',
    component: CustomerBookingComponent,
    canDeactivate: [pendingCustomerBookingGuard],
    title: 'Novo agendamento | SpaFlow'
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
export class CustomerRoutingModule { }
