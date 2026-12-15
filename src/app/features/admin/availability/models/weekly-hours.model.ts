import {
    AvailabilityDay
} from './availability-day.model';

export interface WeeklyHours {

    readonly id: string;

    readonly tenantId: string;

    readonly professionalId: string | null;

    readonly dayOfWeek: AvailabilityDay;

    readonly start: string;

    readonly end: string;
}
