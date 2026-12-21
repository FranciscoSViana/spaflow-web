import type { CanDeactivateFn } from '@angular/router';
import type { Home } from '../home/home';
import type { PublicBookingManagementComponent } from '../booking-management/public-booking-management.component';

function confirmLeave(pending: boolean): boolean {
  return !pending || globalThis.confirm('Há uma solicitação sem resultado confirmado. Ao sair, perderemos a possibilidade de repetir a mesma solicitação nesta página. Deseja sair mesmo assim?');
}
export const pendingPublicBookingGuard: CanDeactivateFn<Home> = component =>
  confirmLeave(component.booking.hasPendingBooking());
export const pendingPublicManagementGuard: CanDeactivateFn<PublicBookingManagementComponent> = component =>
  confirmLeave(component.flow.hasPendingOperation());
