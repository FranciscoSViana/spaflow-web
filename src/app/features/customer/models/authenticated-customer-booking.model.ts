import type { PublicBookingResponse } from '../../public/models/public-booking.model';

export interface CreateAuthenticatedCustomerBookingRequest {
  readonly serviceId: string;
  readonly professionalId: string;
  readonly start: string;
  readonly phone: string | null;
  readonly customerMessage: string | null;
}

export interface AuthenticatedCustomerBookingResult {
  readonly booking: PublicBookingResponse;
  readonly replayed: boolean;
}
