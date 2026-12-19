import {
    describe,
    expect,
    it
} from 'vitest';

import {
    Booking
} from '../models/booking.model';

import {
    BOOKING_STATUSES,
    BOOKING_STATUS_LABELS,
    isBookingStatus
} from '../models/booking-status.model';

import {
    BookingStatusHistory
} from '../models/booking-status-history.model';

import {

    isBooking,

    normalizeBooking,

    normalizeBookingList,

    isBookingStatusHistory,

    normalizeBookingStatusHistory,

    normalizeBookingStatusHistoryList

} from './booking-response.validator';

describe('BookingResponseValidator', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const bookingId =
        '22222222-2222-4222-8222-222222222222';

    const otherTenant =
        '33333333-3333-4333-8333-333333333333';

    const customerId =
        '44444444-4444-4444-8444-444444444444';

    const professionalId =
        '55555555-5555-4555-8555-555555555555';

    const serviceId =
        '66666666-6666-4666-8666-666666666666';

    const historyId =
        '77777777-7777-4777-8777-777777777777';

    const actorId =
        '88888888-8888-4888-8888-888888888888';

    const booking: Booking = {

        id: bookingId,

        tenantId,

        customerId,

        professionalId,

        serviceId,

        start: '2027-01-15T12:00:00Z',

        end: '2027-01-15T13:00:00Z',

        occupiedStart: '2027-01-15T11:50:00Z',

        occupiedEnd: '2027-01-15T13:10:00Z',

        status: 'CONFIRMED',

        serviceNameSnapshot: 'Massagem Relaxante',

        durationMinutesSnapshot: 60,

        bufferBeforeMinutesSnapshot: 10,

        bufferAfterMinutesSnapshot: 10,

        priceSnapshot: 180.50,

        customerMessage: null,

        expiresAt: null,

        createdAt: '2026-12-16T12:00:00Z',

        updatedAt: '2026-12-16T12:05:00Z',

        scheduleRevision: 0

    };

    const history: BookingStatusHistory = {

        id: historyId,

        tenantId,

        bookingId,

        previousStatus: 'PENDING_CONFIRMATION',

        newStatus: 'CONFIRMED',

        changedBy: actorId,

        reason: null,

        changedAt: '2026-12-16T12:05:00Z',

        actorType: 'ADMIN_USER',

        actorCustomerId: null

    };

    describe('Booking status', () => {

        it.each(BOOKING_STATUSES)(

            'should recognize backend status %s',

            status => {

                expect(
                    isBookingStatus(status)
                ).toBe(true);

                expect(
                    BOOKING_STATUS_LABELS[status]
                ).toBeTruthy();
            }
        );

        it.each([

            'UNKNOWN',

            'PENDING',

            '',

            null,

            1

        ])('should reject unknown status %s',

            status => {

                expect(
                    isBookingStatus(status)
                ).toBe(false);
            }
        );
    });

    describe('Booking response', () => {

        it('should accept a valid booking', () => {

            expect(
                isBooking(booking)
            ).toBe(true);
        });

        it('should preserve snapshots', () => {

            const result = normalizeBooking(

                booking,

                tenantId,

                bookingId
            );

            expect(result).toEqual(booking);

            expect(
                result.priceSnapshot
            ).toBe(180.50);

            expect(
                Object.isFrozen(result)
            ).toBe(true);
        });

        it('should preserve fractional timestamp precision', () => {

            const value = {

                ...booking,

                updatedAt:
                    '2026-12-16T12:05:00.123456Z'
            };

            expect(
                normalizeBooking(value, tenantId).updatedAt
            ).toBe(value.updatedAt);
        });

        it('should discard unexpected response fields', () => {

            const result = normalizeBooking({

                ...booking,

                internalProperty: 'ignored'

            }, tenantId);

            expect(result).not.toHaveProperty(
                'internalProperty'
            );
        });

        it.each([

            { id: 'invalid' },

            { tenantId: null },

            { customerId: null },

            { professionalId: 'invalid' },

            { serviceId: 'invalid' },

            { status: 'UNKNOWN' },

            { start: 'invalid' },

            { end: booking.start },

            { occupiedStart: booking.end },

            { occupiedEnd: booking.start },

            { serviceNameSnapshot: '   ' },

            { durationMinutesSnapshot: 0 },

            { durationMinutesSnapshot: 481 },

            { bufferBeforeMinutesSnapshot: -1 },

            { bufferAfterMinutesSnapshot: 241 },

            { priceSnapshot: -1 },

            { priceSnapshot: Number.NaN },

            { customerMessage: 'a'.repeat(1001) },

            { expiresAt: 'invalid' },

            { createdAt: null },

            { updatedAt: 'invalid' },

            { scheduleRevision: -1 },

            { scheduleRevision: 1.5 },

            { scheduleRevision: Number.MAX_SAFE_INTEGER + 1 }

        ])('should reject malformed booking %o',

            patch => {

                expect(
                    isBooking({

                        ...booking,

                        ...patch

                    })
                ).toBe(false);
            }
        );

        it('should reject a cross-tenant response', () => {

            expect(
                () => normalizeBooking(

                    booking,

                    otherTenant

                )
            ).toThrow();
        });

        it('should reject an unexpected booking identifier', () => {

            expect(
                () => normalizeBooking(

                    booking,

                    tenantId,

                    otherTenant

                )
            ).toThrow();
        });

        it('should reject an invalid expected tenant', () => {

            expect(
                () => normalizeBooking(

                    booking,

                    'invalid'

                )
            ).toThrow();
        });
    });

    describe('Booking lists', () => {

        it('should accept an empty list', () => {

            const result =
                normalizeBookingList([], tenantId);

            expect(result).toEqual([]);

            expect(
                Object.isFrozen(result)
            ).toBe(true);
        });

        it('should normalize a booking list', () => {

            const result =
                normalizeBookingList([booking], tenantId);

            expect(result).toEqual([booking]);

            expect(
                Object.isFrozen(result[0])
            ).toBe(true);
        });

        it('should reject paginated response envelopes', () => {

            expect(
                () => normalizeBookingList({

                    content: [booking]

                }, tenantId)
            ).toThrow();
        });

        it('should reject duplicates', () => {

            expect(
                () => normalizeBookingList([

                    booking,

                    booking

                ], tenantId)
            ).toThrow();
        });

        it('should reject a mixed tenant list', () => {

            expect(
                () => normalizeBookingList([

                    booking,

                    {

                        ...booking,

                        id: otherTenant,

                        tenantId: otherTenant
                    }

                ], tenantId)
            ).toThrow();
        });

        it('should validate tenant even for empty lists', () => {

            expect(
                () => normalizeBookingList([], 'invalid')
            ).toThrow();
        });
    });

    describe('Booking status history', () => {

        it('should accept administrator history', () => {

            expect(
                isBookingStatusHistory(history)
            ).toBe(true);
        });

        it('should preserve history and actor information', () => {

            const result =
                normalizeBookingStatusHistory(

                    history,

                    tenantId,

                    bookingId
                );

            expect(result).toEqual(history);

            expect(
                Object.isFrozen(result)
            ).toBe(true);
        });

        it('should accept initial history without previous status', () => {

            expect(
                isBookingStatusHistory({

                    ...history,

                    previousStatus: null,

                    newStatus: 'PENDING_CONFIRMATION'

                })
            ).toBe(true);
        });

        it('should accept a public customer actor', () => {

            expect(
                isBookingStatusHistory({

                    ...history,

                    actorType: 'PUBLIC_CUSTOMER',

                    changedBy: null,

                    actorCustomerId: customerId

                })
            ).toBe(true);
        });

        it.each([

            'SYSTEM',

            'LEGACY_UNSPECIFIED'

        ])('should accept an identity-less actor %s',

            actorType => {

                expect(
                    isBookingStatusHistory({

                        ...history,

                        actorType,

                        changedBy: null,

                        actorCustomerId: null

                    })
                ).toBe(true);
            }
        );

        it.each([

            { previousStatus: 'UNKNOWN' },

            { newStatus: 'UNKNOWN' },

            { newStatus: history.previousStatus },

            { changedBy: null },

            { actorCustomerId: customerId },

            { actorType: 'PUBLIC_CUSTOMER' },

            { actorType: 'SYSTEM' },

            { actorType: 'UNKNOWN' },

            { changedAt: 'invalid' },

            { reason: 'a'.repeat(501) }

        ])('should reject malformed history %o',

            patch => {

                expect(
                    isBookingStatusHistory({

                        ...history,

                        ...patch

                    })
                ).toBe(false);
            }
        );

        it('should reject history from another tenant', () => {

            expect(
                () => normalizeBookingStatusHistory(

                    history,

                    otherTenant,

                    bookingId

                )
            ).toThrow();
        });

        it('should reject history from another booking', () => {

            expect(
                () => normalizeBookingStatusHistory(

                    history,

                    tenantId,

                    otherTenant

                )
            ).toThrow();
        });

        it('should normalize history lists', () => {

            const result =
                normalizeBookingStatusHistoryList(

                    [history],

                    tenantId,

                    bookingId

                );

            expect(result).toEqual([history]);

            expect(
                Object.isFrozen(result)
            ).toBe(true);
        });

        it('should accept an empty history list', () => {

            expect(
                normalizeBookingStatusHistoryList(

                    [],

                    tenantId,

                    bookingId
                )
            ).toEqual([]);
        });

        it('should reject duplicate history events', () => {

            expect(
                () => normalizeBookingStatusHistoryList(

                    [history, history],

                    tenantId,

                    bookingId
                )
            ).toThrow();
        });

        it('should validate context for empty history lists', () => {

            expect(
                () => normalizeBookingStatusHistoryList(

                    [],

                    tenantId,

                    'invalid'
                )
            ).toThrow();
        });
    });
    it('retains precise registration numbers and rejects malformed numbers', () => {
        const numbered = { ...booking, recordNumber: '9223372036854775807',
            customerRecordNumber: '17', professionalRecordNumber: null };
        expect(normalizeBooking(numbered, tenantId)).toEqual(numbered);
        expect(() => normalizeBooking({ ...numbered, recordNumber: bookingId }, tenantId)).toThrow();
        expect(() => normalizeBooking({ ...numbered, customerRecordNumber: 17 }, tenantId)).toThrow();
    });

});
