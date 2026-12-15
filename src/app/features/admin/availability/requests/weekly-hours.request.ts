import {
    AvailabilityDay
} from '../models/availability-day.model';

export interface WeeklyHoursRequest {

    readonly professionalId: string | null;

    readonly dayOfWeek: AvailabilityDay;

    readonly start: string;

    readonly end: string;
}
