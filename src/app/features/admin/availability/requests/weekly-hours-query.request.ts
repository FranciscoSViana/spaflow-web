import {
    AvailabilityDay
} from '../models/availability-day.model';

export interface WeeklyHoursQueryRequest {

    readonly professionalId: string | null;

    readonly dayOfWeek?: AvailabilityDay;
}
