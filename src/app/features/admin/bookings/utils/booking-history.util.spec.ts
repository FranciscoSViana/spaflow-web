import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    describe,
    expect,
    it
} from 'vitest';

import {
    BookingStatusHistory
} from '../models/booking-status-history.model';

import {
    bookingDetailsErrorMessage,
    bookingHistoryActorIdentifier,
    bookingHistoryActorLabel,
    bookingHistoryTransitionLabel,
    sortBookingStatusHistory
} from './booking-history.util';

describe('BookingHistoryUtil', () => {

    const id =
        '11111111-1111-4111-8111-111111111111';

    const event: BookingStatusHistory = {

        id,

        tenantId: id,

        bookingId: id,

        previousStatus: 'PENDING_CONFIRMATION',

        newStatus: 'CONFIRMED',

        changedBy: id,

        actorCustomerId: null,

        actorType: 'ADMIN_USER',

        reason: null,

        changedAt: '2030-01-10T12:00:00Z'
    };

    it('labels an administrative actor', () => {

        expect(
            bookingHistoryActorLabel(event)
        ).toBe('Administrador');

        expect(
            bookingHistoryActorIdentifier(event)
        ).toBe(id);
    });

    it('identifies a public customer', () => {

        const customerEvent: BookingStatusHistory = {

            ...event,

            actorType: 'PUBLIC_CUSTOMER',

            changedBy: null,

            actorCustomerId: id
        };

        expect(
            bookingHistoryActorLabel(customerEvent)
        ).toBe('Cliente');

        expect(
            bookingHistoryActorIdentifier(customerEvent)
        ).toBe(id);
    });

    it('does not invent an actor for system events', () => {

        const systemEvent: BookingStatusHistory = {

            ...event,

            actorType: 'SYSTEM',

            changedBy: null
        };

        expect(
            bookingHistoryActorLabel(systemEvent)
        ).toBe('Sistema');

        expect(
            bookingHistoryActorIdentifier(systemEvent)
        ).toBeNull();
    });

    it('preserves unspecified historical actors', () => {

        const legacy: BookingStatusHistory = {

            ...event,

            actorType: 'LEGACY_UNSPECIFIED',

            changedBy: null
        };

        expect(
            bookingHistoryActorLabel(legacy)
        ).toBe('Registro histórico');

        expect(
            bookingHistoryActorIdentifier(legacy)
        ).toBeNull();
    });

    it('labels the initial registration', () => {

        expect(bookingHistoryTransitionLabel({

            ...event,

            previousStatus: null,

            newStatus: 'PENDING_CONFIRMATION'

        })).toBe(
            'Registro inicial: Pendente de confirmação'
        );
    });

    it('labels a status transition', () => {

        expect(
            bookingHistoryTransitionLabel(event)
        ).toBe(
            'Pendente de confirmação → Confirmado'
        );
    });

    it('sorts without mutating the response', () => {

        const earlier = {

            ...event,

            changedAt: '2030-01-09T12:00:00Z'
        };

        const source = Object.freeze([
            event,
            earlier
        ]);

        expect(
            sortBookingStatusHistory(source)
        ).toEqual([earlier, event]);

        expect(source[0]).toBe(event);
    });

    it('preserves nanosecond ordering', () => {

        const earlier = {

            ...event,

            changedAt: '2030-01-10T12:00:00.000000001Z'
        };

        const later = {

            ...event,

            changedAt: '2030-01-10T12:00:00.000000002Z'
        };

        expect(
            sortBookingStatusHistory([later, earlier])
        ).toEqual([earlier, later]);
    });

    it('preserves response order for identical instants', () => {

        const other = {

            ...event,

            reason: 'Outro registro'
        };

        expect(
            sortBookingStatusHistory([other, event])
        ).toEqual([other, event]);
    });

    it('does not expose a private 404 error body', () => {

        const error = new HttpErrorResponse({

            status: 404,

            error: {
                message: 'internal details'
            }
        });

        expect(
            bookingDetailsErrorMessage(error)
        ).toBe(
            'Agendamento não localizado ou indisponível.'
        );
    });

    it('handles an empty history', () => {

        expect(
            sortBookingStatusHistory([])
        ).toEqual([]);
    });
});
