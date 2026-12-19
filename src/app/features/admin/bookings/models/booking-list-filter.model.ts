import {
    BookingStatus
} from './booking-status.model';

export interface BookingListFilter {

    readonly fromDate: string;

    readonly toDate: string;

    readonly customerId: string;

    readonly professionalId: string;
    readonly customerRecordNumber?: string;
    readonly professionalRecordNumber?: string;

    readonly status: BookingStatus | '';
}

export interface BookingListSummary {

    readonly total: number;

    readonly pending: number;

    readonly confirmed: number;

    readonly completed: number;
}
