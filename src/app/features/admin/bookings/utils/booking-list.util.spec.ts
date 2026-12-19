import {
    describe,
    expect,
    it
} from 'vitest';

import {
    Booking
} from '../models/booking.model';

import {
    BookingListFilter
} from '../models/booking-list-filter.model';

import {
    buildBookingListQuery,
    defaultBookingListFilter,
    formatBookingPrice,
    sortBookingList,
    summarizeBookingList
} from './booking-list.util';

describe('BookingListUtil', () => {

    const timezone = 'America/Sao_Paulo';

    const id =
        '11111111-1111-4111-8111-111111111111';

    const filter: BookingListFilter = {

        fromDate: '2030-01-10',

        toDate: '2030-01-10',

        customerId: '',

        professionalId: '',

        status: ''
    };

    const booking: Booking = {

        id,

        tenantId: id,

        customerId: id,

        professionalId: id,

        serviceId: id,

        start: '2030-01-10T12:00:00Z',

        end: '2030-01-10T13:00:00Z',

        occupiedStart: '2030-01-10T12:00:00Z',

        occupiedEnd: '2030-01-10T13:00:00Z',

        status: 'CONFIRMED',

        serviceNameSnapshot: 'Massagem',

        durationMinutesSnapshot: 60,

        bufferBeforeMinutesSnapshot: 0,

        bufferAfterMinutesSnapshot: 0,

        priceSnapshot: 180,

        customerMessage: null,

        expiresAt: null,

        createdAt: '2030-01-01T12:00:00Z',

        updatedAt: '2030-01-01T12:00:00Z',

        scheduleRevision: 0
    };

    it('uses the establishment local date', () => {

        expect(defaultBookingListFilter(

            timezone,

            Date.parse('2030-01-10T01:00:00Z')

        ).fromDate).toBe('2030-01-09');
    });

    it('includes the final date in Sao Paulo', () => {

        expect(
            buildBookingListQuery(filter, timezone)
        ).toEqual({

            from: '2030-01-10T03:00:00.000Z',

            to: '2030-01-11T03:00:00.000Z'
        });
    });

    it('supports explicitly selected UTC', () => {

        expect(
            buildBookingListQuery(filter, 'UTC')
        ).toEqual({

            from: '2030-01-10T00:00:00.000Z',

            to: '2030-01-11T00:00:00.000Z'
        });
    });

    it.each([

        ['2026-03-08', 23],

        ['2026-11-01', 25]

    ] as const)(
        'handles daylight saving on %s',
        (date, hours) => {

            const query = buildBookingListQuery({

                ...filter,

                fromDate: date,

                toDate: date

            }, 'America/New_York');

            expect(

                Date.parse(query.to!)
                - Date.parse(query.from!)

            ).toBe(hours * 3_600_000);
        }
    );

    it('rejects an inverted date range', () => {

        expect(() => buildBookingListQuery({

            ...filter,

            toDate: '2030-01-09'

        }, timezone)).toThrow();
    });

    it('rejects invalid calendar dates', () => {

        expect(() => buildBookingListQuery({

            ...filter,

            fromDate: '2030-02-30'

        }, timezone)).toThrow();
    });

    it('accepts exactly 31 calendar days', () => {

        expect(() => buildBookingListQuery({

            ...filter,

            fromDate: '2030-01-01',

            toDate: '2030-01-31'

        }, timezone)).not.toThrow();
    });

    it('rejects a period longer than 31 days', () => {

        expect(() => buildBookingListQuery({

            ...filter,

            fromDate: '2030-01-01',

            toDate: '2030-02-01'

        }, timezone)).toThrow();
    });

    it('rejects invalid timezones', () => {

        expect(() => buildBookingListQuery(

            filter,

            'Invalid/Timezone'

        )).toThrow();
    });

    it('preserves authorized query filters', () => {

        expect(
            buildBookingListQuery({

                ...filter,

                status: 'CONFIRMED',

                customerId: id,

                professionalId: id

            }, timezone)
        ).toMatchObject({

            status: 'CONFIRMED',

            customerId: id,

            professionalId: id
        });
    });

    it('rejects invalid identifiers', () => {

        expect(() => buildBookingListQuery({

            ...filter,

            customerId: 'invalid'

        }, timezone)).toThrow();
    });

    it('sorts by appointment start without mutating input', () => {

        const earlier: Booking = {

            ...booking,

            start: '2030-01-10T09:00:00Z'
        };

        const input = Object.freeze([
            booking,
            earlier
        ]);

        expect(
            sortBookingList(input)
        ).toEqual([earlier, booking]);

        expect(input[0]).toBe(booking);
    });

    it('calculates the summary of filtered results', () => {

        expect(summarizeBookingList([

            booking,

            {
                ...booking,
                status: 'PENDING_CONFIRMATION'
            },

            {
                ...booking,
                status: 'COMPLETED'
            },

            {
                ...booking,
                status: 'CANCELLED'
            }

        ])).toEqual({

            total: 4,

            pending: 1,

            confirmed: 1,

            completed: 1
        });
    });

    it('returns a zero summary for empty results', () => {

        expect(
            summarizeBookingList([])
        ).toEqual({

            total: 0,

            pending: 0,

            confirmed: 0,

            completed: 0
        });
    });

    it('formats the historical price in BRL', () => {

        expect(
            formatBookingPrice(180)
        ).toMatch(/R\$\s*180,00/);
    });
});
