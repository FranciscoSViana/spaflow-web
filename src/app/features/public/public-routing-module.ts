import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { Home } from './home/home';
import { PublicBookingManagementComponent } from './booking-management/public-booking-management.component';
import { pendingPublicBookingGuard, pendingPublicManagementGuard } from './guards/public-booking-pending.guard';

const routes: Routes = [
  {
    path: '',
    component: Home,
    pathMatch: 'full',
    canDeactivate: [pendingPublicBookingGuard],
    title: 'Bem-estar | SpaFlow'
  },
  {
    path: 'agendamentos',
    component: PublicBookingManagementComponent,
    canDeactivate: [pendingPublicManagementGuard],
    title: 'Consultar agendamento | SpaFlow'
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class PublicRoutingModule { }
