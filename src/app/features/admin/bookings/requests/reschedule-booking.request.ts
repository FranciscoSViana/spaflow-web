import {
    BookingPolicyOverrideRequest
} from './booking-policy-override.request';

export interface RescheduleBookingRequest
    extends BookingPolicyOverrideRequest {

    readonly start: string;

    readonly reason?: string | null;
}
