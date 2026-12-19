import {
    BookingStatus
} from './booking-status.model';

export interface Booking {

    readonly id: string;
    readonly recordNumber?: string;
    readonly customerRecordNumber?: string | null;
    readonly professionalRecordNumber?: string | null;

    readonly tenantId: string;

    readonly customerId: string;

    readonly professionalId: string;

    readonly serviceId: string;

    readonly start: string;

    readonly end: string;

    readonly occupiedStart: string;

    readonly occupiedEnd: string;

    readonly status: BookingStatus;

    readonly serviceNameSnapshot: string;

    readonly durationMinutesSnapshot: number;

    readonly bufferBeforeMinutesSnapshot: number;

    readonly bufferAfterMinutesSnapshot: number;

    readonly priceSnapshot: number;

    readonly customerMessage: string | null;

    readonly expiresAt: string | null;

    readonly createdAt: string;

    readonly updatedAt: string;

    readonly scheduleRevision: number;
}
