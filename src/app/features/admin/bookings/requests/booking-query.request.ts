import {
    BookingStatus
} from '../models/booking-status.model';

export interface BookingQueryRequest {

    readonly customerId?: string | null;

    readonly professionalId?: string | null;
    readonly customerRecordNumber?: string | null;
    readonly professionalRecordNumber?: string | null;

    readonly status?: BookingStatus | null;

    readonly from?: string | null;

    readonly to?: string | null;
}
