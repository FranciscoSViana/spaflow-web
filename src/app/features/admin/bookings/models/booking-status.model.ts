export const BOOKING_STATUSES = Object.freeze([

    'PENDING_CONFIRMATION',

    'CONFIRMED',

    'CANCELLED',

    'COMPLETED',

    'NO_SHOW',

    'EXPIRED'

] as const);

export type BookingStatus =
    typeof BOOKING_STATUSES[number];

const BOOKING_STATUS_INDEX: ReadonlySet<string> =
    new Set<string>(BOOKING_STATUSES);

export const BOOKING_STATUS_LABELS:
    Readonly<Record<BookingStatus, string>> =
    Object.freeze({

        PENDING_CONFIRMATION:
            'Pendente de confirmação',

        CONFIRMED:
            'Confirmado',

        CANCELLED:
            'Cancelado',

        COMPLETED:
            'Concluído',

        NO_SHOW:
            'Não compareceu',

        EXPIRED:
            'Expirado'

    });

export function isBookingStatus(
    value: unknown
): value is BookingStatus {

    return typeof value === 'string'
        && BOOKING_STATUS_INDEX.has(value);
}
