import {
    Booking
} from '../models/booking.model';

export type BookingLifecycleAction =
    | 'confirm'
    | 'cancel'
    | 'reschedule'
    | 'complete'
    | 'no-show';

export const BOOKING_LIFECYCLE_ACTIONS:
    readonly BookingLifecycleAction[] = Object.freeze([
        'confirm',
        'cancel',
        'reschedule',
        'complete',
        'no-show'
    ]);

export const BOOKING_LIFECYCLE_LABELS:
    Readonly<Record<BookingLifecycleAction, string>> =
    Object.freeze({

        confirm: 'Confirmar agendamento',

        cancel: 'Cancelar agendamento',

        reschedule: 'Reagendar atendimento',

        complete: 'Concluir atendimento',

        'no-show': 'Registrar ausência'
    });

export const BOOKING_NO_SHOW_GRACE_MINUTES = 15;

export function supportsBookingPolicyOverride(
    action: BookingLifecycleAction
): boolean {

    return action === 'cancel'
        || action === 'reschedule';
}

export function isBookingLifecycleActionAllowed(
    booking: Booking,
    action: BookingLifecycleAction,
    now: number = Date.now()
): boolean {

    const start = Date.parse(booking.start);

    const end = Date.parse(booking.end);

    if (
        !Number.isFinite(now)
        || !Number.isFinite(start)
        || !Number.isFinite(end)
        || end <= start
    ) {
        return false;
    }

    const pending =
        booking.status === 'PENDING_CONFIRMATION';

    const confirmed =
        booking.status === 'CONFIRMED';

    const pendingValid =
        pending
        && booking.expiresAt !== null
        && Date.parse(booking.expiresAt) > now;

    const futureActive =
        (pendingValid || confirmed)
        && start > now;

    switch (action) {

        case 'confirm':

            return pendingValid && start > now;

        case 'cancel':
        case 'reschedule':

            return futureActive;

        case 'complete':

            return confirmed && now >= end;

        case 'no-show':

            return confirmed
                && now >= start
                    + BOOKING_NO_SHOW_GRACE_MINUTES * 60_000;

        default:

            return false;
    }
}

export function availableBookingLifecycleActions(
    booking: Booking,
    now: number = Date.now()
): readonly BookingLifecycleAction[] {

    return BOOKING_LIFECYCLE_ACTIONS.filter(
        action => isBookingLifecycleActionAllowed(
            booking,
            action,
            now
        )
    );
}
