export type PublicVerificationChannel = 'EMAIL' | 'SMS';
export type PublicBookingStatus = 'PENDING_CONFIRMATION' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW' | 'EXPIRED';

export interface StartPublicVerificationRequest {
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly channel: PublicVerificationChannel;
}

export interface StartPublicVerificationResponse {
  readonly verificationId: string;
  readonly channel: PublicVerificationChannel;
  readonly expiresAt: string;
}

export interface VerifyPublicCustomerResponse {
  readonly verified: true;
  readonly verificationToken: string;
  readonly tokenExpiresAt: string;
}

export interface CreatePublicBookingRequest {
  readonly verificationToken: string;
  readonly serviceId: string;
  readonly professionalId: string;
  readonly start: string;
  readonly customerMessage: string | null;
}

export interface PublicBookingResponse {
  readonly bookingId: string;
  readonly serviceId: string;
  readonly professionalId: string;
  readonly serviceName: string;
  readonly start: string;
  readonly end: string;
  readonly status: PublicBookingStatus;
  readonly price: number;
  readonly expiresAt: string | null;
}

export interface PublicBookingSelection {
  readonly slug: string;
  readonly serviceId: string;
  readonly professionalId: string;
  readonly serviceName: string;
  readonly professionalName: string;
  readonly start: string;
  readonly end: string;
  readonly price: number;
  readonly timezone: string;
}
