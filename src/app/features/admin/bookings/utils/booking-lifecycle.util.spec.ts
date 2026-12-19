import {
    describe,
    expect,
    it
} from 'vitest';

import {
    Booking
} from '../models/booking.model';

import {
    BOOKING_LIFECYCLE_ACTIONS,
    availableBookingLifecycleActions,
    isBookingLifecycleActionAllowed,
    supportsBookingPolicyOverride
} from './booking-lifecycle.util';

describe('BookingLifecycleUtil', () => {

    const now = Date.parse(
        '2030-01-10T11:00:00Z'
    );

    const booking: Booking = {

        id: '11111111-1111-4111-8111-111111111111',

        tenantId: '22222222-2222-4222-8222-222222222222',

        customerId: '33333333-3333-4333-8333-333333333333',

        professionalId: '44444444-4444-4444-8444-444444444444',

        serviceId: '55555555-5555-4555-8555-555555555555',

        start: '2030-01-10T12:00:00Z',

        end: '2030-01-10T13:00:00Z',

        occupiedStart: '2030-01-10T11:50:00Z',

        occupiedEnd: '2030-01-10T13:10:00Z',

        status: 'CONFIRMED',

        serviceNameSnapshot: 'Massagem',

        durationMinutesSnapshot: 60,

        bufferBeforeMinutesSnapshot: 10,

        bufferAfterMinutesSnapshot: 10,

        priceSnapshot: 180,

        customerMessage: null,

        expiresAt: null,

        createdAt: '2030-01-01T12:00:00Z',

        updatedAt: '2030-01-01T12:00:00Z',

        scheduleRevision: 0
    };

    const pending: Booking = {
        ...booking,

        status: 'PENDING_CONFIRMATION',

        expiresAt: '2030-01-10T11:30:00Z'
    };

    it('allows confirmation of a valid pending booking', () => {

        expect(
            isBookingLifecycleActionAllowed(
                pending, 'confirm', now
            )
        ).toBe(true);
    });

    it('does not confirm an already confirmed booking', () => {

        expect(
            isBookingLifecycleActionAllowed(
                booking, 'confirm', now
            )
        ).toBe(false);
    });

    it('allows cancellation and rescheduling of a future confirmed booking', () => {

        expect(
            availableBookingLifecycleActions(
                booking, now
            )
        ).toEqual([
            'cancel',
            'reschedule'
        ]);
    });

    it('allows the three valid pending transitions', () => {

        expect(
            availableBookingLifecycleActions(
                pending, now
            )
        ).toEqual([
            'confirm',
            'cancel',
            'reschedule'
        ]);
    });

    it('blocks an expired pending booking', () => {

        expect(
            availableBookingLifecycleActions(
                pending,
                Date.parse(pending.expiresAt!)
            )
        ).toEqual([]);
    });

    it('blocks a pending booking without an expiration date', () => {

        expect(
            availableBookingLifecycleActions({
                ...pending,
                expiresAt: null
            }, now)
        ).toEqual([]);
    });

    it.each([
        'CANCELLED',
        'COMPLETED',
        'NO_SHOW',
        'EXPIRED'
    ] as const)(
        'does not allow transitions from terminal status %s',
        status => {

            expect(
                availableBookingLifecycleActions({
                    ...booking,
                    status
                }, now)
            ).toEqual([]);
        }
    );

    it('does not cancel an already started booking', () => {

        expect(
            isBookingLifecycleActionAllowed(
                booking,
                'cancel',
                Date.parse(booking.start)
            )
        ).toBe(false);
    });

    it('does not reschedule an already started booking', () => {

        expect(
            isBookingLifecycleActionAllowed(
                booking,
                'reschedule',
                Date.parse(booking.start)
            )
        ).toBe(false);
    });

    it('does not complete a booking before its end', () => {

        expect(
            isBookingLifecycleActionAllowed(
                booking,
                'complete',
                Date.parse(booking.end) - 1
            )
        ).toBe(false);
    });

    it('allows completion exactly at the end', () => {

        expect(
            isBookingLifecycleActionAllowed(
                booking,
                'complete',
                Date.parse(booking.end)
            )
        ).toBe(true);
    });

    it('blocks no-show before the grace period expires', () => {

        expect(
            isBookingLifecycleActionAllowed(
                booking,
                'no-show',
                Date.parse(booking.start) + 899_999
            )
        ).toBe(false);
    });

    it('allows no-show after fifteen minutes', () => {

        expect(
            isBookingLifecycleActionAllowed(
                booking,
                'no-show',
                Date.parse(booking.start) + 900_000
            )
        ).toBe(true);
    });

    it('rejects invalid temporal data', () => {

        expect(
            availableBookingLifecycleActions({
                ...booking,
                start: 'invalid'
            }, now)
        ).toEqual([]);
    });

    it.each(BOOKING_LIFECYCLE_ACTIONS)(
        'restricts policy overrides for %s',
        action => {

            expect(
                supportsBookingPolicyOverride(action)
            ).toBe(
                action === 'cancel'
                || action === 'reschedule'
            );
        }
    );
});
