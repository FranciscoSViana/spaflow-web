import {
    BookingPolicyOverrideRequest
} from './booking-policy-override.request';

export interface CreateBookingRequest
    extends BookingPolicyOverrideRequest {

    readonly customerId: string;

    readonly professionalId: string;

    readonly serviceId: string;

    readonly start: string;

    readonly customerMessage?: string | null;
}
