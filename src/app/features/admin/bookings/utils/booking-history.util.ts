import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    BookingStatusHistory,
    BOOKING_ACTOR_TYPE_LABELS
} from '../models/booking-status-history.model';

import {
    BOOKING_STATUS_LABELS
} from '../models/booking-status.model';

import {
    bookingListErrorMessage
} from './booking-list.util';

function fractionalPart(value: string): string {

    return (
        value.match(/\.(\d{1,9})Z$/)?.[1] ?? ''
    ).padEnd(9, '0');
}

export function sortBookingStatusHistory(
    events: readonly BookingStatusHistory[]
): readonly BookingStatusHistory[] {

    return [...events].sort((first, second): number => {

        const difference =
            Date.parse(first.changedAt)
            - Date.parse(second.changedAt);

        if (difference !== 0) {

            return difference;
        }

        const left =
            fractionalPart(first.changedAt);

        const right =
            fractionalPart(second.changedAt);

        if (left === right) {

            // Preserva a ordem recebida quando os instantes
            // são rigorosamente iguais.
            return 0;
        }

        return left < right ? -1 : 1;
    });
}

export function bookingHistoryTransitionLabel(
    event: BookingStatusHistory
): string {

    const current =
        BOOKING_STATUS_LABELS[event.newStatus];

    if (event.previousStatus === null) {

        return `Registro inicial: ${current}`;
    }

    return (
        BOOKING_STATUS_LABELS[event.previousStatus]
        + ' → '
        + current
    );
}

export function bookingHistoryActorLabel(
    event: BookingStatusHistory
): string {

    return BOOKING_ACTOR_TYPE_LABELS[event.actorType];
}

export function bookingHistoryActorIdentifier(
    event: BookingStatusHistory
): string | null {

    switch (event.actorType) {

        case 'ADMIN_USER':

            return event.changedBy;

        case 'PUBLIC_CUSTOMER':

            return event.actorCustomerId;

        case 'SYSTEM':

        case 'LEGACY_UNSPECIFIED':

            return null;
    }
}

export function bookingDetailsErrorMessage(
    error: unknown
): string {

    if (
        error instanceof HttpErrorResponse
        && error.status === 404
    ) {

        return 'Agendamento não localizado ou indisponível.';
    }

    return bookingListErrorMessage(error);
}
