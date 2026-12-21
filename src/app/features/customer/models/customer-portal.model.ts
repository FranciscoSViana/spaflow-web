export type CustomerBookingStatus = 'PENDING_CONFIRMATION' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW' | 'EXPIRED';
export type CustomerSpaStatus = 'TRIAL' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
export type CustomerPaymentStatus = 'RECEIVED' | 'REFUNDED' | 'PARTIALLY_REFUNDED' | 'INCONSISTENT';
export type CustomerPaymentMethod = 'PIX' | 'CASH' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'BANK_TRANSFER' | 'OTHER';
export type CustomerPaymentSource = 'MANUAL' | 'ONLINE';
export type CustomerLinkStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
export type CustomerLinkState = CustomerLinkStatus | 'CONFIRMED' | 'AUTHORIZATION_EXPIRED' | 'AUTHORIZATION_REVOKED' | 'AUTHORIZATION_UNAVAILABLE';

export interface CustomerPortalProfile {
  readonly userId: string;
  readonly fullName: string;
  readonly email: string;
  readonly emailVerifiedAt: string;
  readonly createdAt: string;
}
export interface CustomerPortalSpa {
  readonly tenantId: string;
  readonly name: string;
  readonly slug: string;
  readonly status: CustomerSpaStatus;
  readonly linkedAt: string;
}
export interface CustomerPortalBooking {
  readonly id: string;
  readonly tenantId: string;
  readonly spaName: string;
  readonly spaSlug: string;
  readonly serviceName: string;
  readonly startAt: string;
  readonly endAt: string;
  readonly status: CustomerBookingStatus;
  readonly durationMinutes: number;
  readonly price: number;
}
export interface CustomerPortalPayment {
  readonly id: string;
  readonly tenantId: string;
  readonly bookingId: string;
  readonly spaName: string;
  readonly spaSlug: string;
  readonly serviceName: string;
  readonly amount: number;
  readonly refundedAmount: number;
  readonly netAmount: number;
  readonly currency: string;
  readonly method: CustomerPaymentMethod;
  readonly source: CustomerPaymentSource;
  readonly status: CustomerPaymentStatus;
  readonly refundCount: number;
  readonly receivedAt: string;
  readonly lastRefundedAt: string | null;
}
export interface CustomerPortalPage<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly size: number;
  readonly hasNext: boolean;
}
export interface CustomerPortalSession {
  readonly userId: string;
  readonly generation: number;
  readonly key: string;
}
export interface CustomerLinkRequest {
  readonly requestId: string;
  readonly tenantId: string;
  readonly status: CustomerLinkStatus;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly reviewedAt: string | null;
}
export interface CustomerLinkDetails extends Omit<CustomerLinkRequest,'status'> {
  readonly status: CustomerLinkState;
  readonly confirmedAt: string | null;
  readonly authorizationExpiresAt: string | null;
  readonly linked: boolean;
  readonly canConfirm: boolean;
}
export interface CustomerLinkConfirmation {
  readonly linkId: string;
  readonly tenantId: string;
  readonly linkedAt: string;
}
