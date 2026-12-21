import type { PublicBookingStatus } from './public-booking.model';
import type { PublicSlot } from './public-catalog.model';

export interface PublicBookingAccessRequest {
  readonly contact: string;
}

export interface PublicBookingAccessChallenge {
  readonly verificationId: string;
  readonly expiresAt: string;
}

export interface PublicBookingAccessCredential {
  readonly verified: true;
  readonly accessToken: string;
  readonly expiresAt: string;
}

export interface PublicBookingActions {
  readonly canCancel: boolean;
  readonly canReschedule: boolean;
}

export interface PublicManagedBooking {
  readonly bookingId: string;
  readonly serviceId: string;
  readonly professionalId: string;
  readonly serviceName: string;
  readonly professionalName: string;
  readonly start: string;
  readonly end: string;
  readonly timezone: string;
  readonly status: PublicBookingStatus;
  readonly scheduleRevision: number;
  readonly price: number;
  readonly currency: 'BRL';
  readonly expiresAt: string | null;
  readonly actions: PublicBookingActions;
}

export interface PublicBookingCancellationRequest {
  readonly reason: string | null;
}

export interface PublicBookingCancellationResponse {
  readonly bookingId: string;
  readonly status: 'CANCELLED';
  readonly actions: PublicBookingActions;
}

export interface PublicBookingRescheduleRequest {
  readonly expectedStart: string;
  readonly expectedScheduleRevision: number;
  readonly start: string;
  readonly reason: string | null;
}

export interface PublicBookingRescheduleResponse {
  readonly bookingId: string;
  readonly start: string;
  readonly end: string;
  readonly status: PublicBookingStatus;
  readonly scheduleRevision: number;
  readonly actions: PublicBookingActions;
  readonly replayed: boolean;
}

export interface PublicBookingAvailabilityDay {
  readonly date: string;
  readonly slots: readonly PublicSlot[];
}

export interface PublicBookingRescheduleAvailability {
  readonly bookingId: string;
  readonly scheduleRevision: number;
  readonly currentStart: string;
  readonly currentEnd: string;
  readonly timezone: string;
  readonly durationMinutes: number;
  readonly from: string;
  readonly to: string;
  readonly days: readonly PublicBookingAvailabilityDay[];
}

export interface PublicBookingDateRange {
  readonly from: string;
  readonly to: string;
}
