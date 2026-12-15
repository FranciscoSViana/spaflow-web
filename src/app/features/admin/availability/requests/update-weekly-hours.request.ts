import {
    AvailabilityDay
} from '../models/availability-day.model';

export interface UpdateWeeklyHoursRequest {

    readonly dayOfWeek: AvailabilityDay;

    readonly start: string;

    readonly end: string;
}
