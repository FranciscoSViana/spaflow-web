import {
    Booking
} from './booking.model';

export interface BookingCreationResult {

    readonly booking: Booking;

    readonly replayed: boolean;
}
