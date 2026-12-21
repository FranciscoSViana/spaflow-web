import type { CanDeactivateFn } from '@angular/router';
import type { CustomerBookingComponent } from '../booking/customer-booking.component';

export const pendingCustomerBookingGuard: CanDeactivateFn<CustomerBookingComponent> = component =>
  !component.flow.hasPendingBooking() || globalThis.confirm(
    'Há um agendamento sem resultado confirmado. Ao sair, a possibilidade de repetir a mesma solicitação será perdida. Consulte seus agendamentos antes de tentar outro. Deseja sair mesmo assim?');
