export type AvailabilityDay =
    | 'MONDAY'
    | 'TUESDAY'
    | 'WEDNESDAY'
    | 'THURSDAY'
    | 'FRIDAY'
    | 'SATURDAY'
    | 'SUNDAY';

export const AVAILABILITY_DAYS: readonly AvailabilityDay[] =
    Object.freeze([
        'MONDAY',
        'TUESDAY',
        'WEDNESDAY',
        'THURSDAY',
        'FRIDAY',
        'SATURDAY',
        'SUNDAY'
    ]);

export const AVAILABILITY_DAY_LABELS:
    Readonly<Record<AvailabilityDay, string>> =
    Object.freeze({
        MONDAY: 'Segunda-feira',
        TUESDAY: 'Terça-feira',
        WEDNESDAY: 'Quarta-feira',
        THURSDAY: 'Quinta-feira',
        FRIDAY: 'Sexta-feira',
        SATURDAY: 'Sábado',
        SUNDAY: 'Domingo'
    });

export function isAvailabilityDay(
    value: unknown
): value is AvailabilityDay {

    return typeof value === 'string'
        && AVAILABILITY_DAYS.some(
            (day: AvailabilityDay): boolean => day === value
        );
}
