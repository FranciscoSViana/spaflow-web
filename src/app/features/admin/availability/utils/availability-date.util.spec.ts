import {
    describe,
    expect,
    it
} from 'vitest';

import {
    availabilityLocalDateTimeToInstant,
    compareAvailabilityLocalTimes,
    currentAvailabilityLocalDate,
    formatAvailabilityInstant,
    instantToAvailabilityLocalDateTime,
    isAvailabilityInstant,
    isAvailabilityLocalDate,
    isAvailabilityLocalTime,
    isAvailabilityOffsetDateTime,
    isValidAvailabilityTimeZone,
    normalizeAvailabilityLocalTime
} from './availability-date.util';

describe('AvailabilityDateUtil', () => {

    describe('LocalTime', () => {

        it.each([
            '00:00',
            '09:00',
            '23:59',
            '09:30:00',
            '09:30:59',
            '09:30:00.123456789'
        ])('should accept valid local time %s', (value) => {

            expect(
                isAvailabilityLocalTime(value)
            ).toBe(true);
        });

        it.each([
            '24:00',
            '09:60',
            '9:00',
            '09:00:60',
            '09:00Z',
            '',
            null,
            900
        ])('should reject invalid local time %s', (value) => {

            expect(
                isAvailabilityLocalTime(value)
            ).toBe(false);
        });

        it('should normalize hours and minutes', () => {

            expect(
                normalizeAvailabilityLocalTime('09:00')
            ).toBe('09:00:00');
        });

        it('should preserve seconds', () => {

            expect(
                normalizeAvailabilityLocalTime('09:00:30')
            ).toBe('09:00:30');
        });

        it('should reject invalid normalization', () => {

            expect(() =>
                normalizeAvailabilityLocalTime('24:00')
            ).toThrow();
        });

        it('should compare earlier local time', () => {

            expect(
                compareAvailabilityLocalTimes(
                    '09:00',
                    '10:00'
                )
            ).toBe(-1);
        });

        it('should compare equivalent local times', () => {

            expect(
                compareAvailabilityLocalTimes(
                    '09:00',
                    '09:00:00'
                )
            ).toBe(0);
        });

        it('should compare fractional seconds', () => {

            expect(
                compareAvailabilityLocalTimes(
                    '09:00:00.000000002',
                    '09:00:00.000000001'
                )
            ).toBe(1);
        });
    });

    describe('LocalDate', () => {

        it.each([
            '2026-12-18',
            '2024-02-29',
            '2000-02-29',
            '0099-01-01'
        ])('should accept valid date %s', (value) => {

            expect(
                isAvailabilityLocalDate(value)
            ).toBe(true);
        });

        it.each([
            '2026-02-29',
            '2026-02-30',
            '2026-13-01',
            '2026-00-01',
            '2026-01-00',
            '2026-04-31',
            '0000-01-01',
            '18/12/2026',
            '2026-1-1',
            null
        ])('should reject invalid date %s', (value) => {

            expect(
                isAvailabilityLocalDate(value)
            ).toBe(false);
        });
    });

    describe('Instant and OffsetDateTime', () => {

        it('should accept UTC instant', () => {

            expect(
                isAvailabilityInstant(
                    '2026-12-18T12:00:00Z'
                )
            ).toBe(true);
        });

        it('should accept fractional UTC instant', () => {

            expect(
                isAvailabilityInstant(
                    '2026-12-18T12:00:00.123456Z'
                )
            ).toBe(true);
        });

        it('should accept explicit offset', () => {

            expect(
                isAvailabilityOffsetDateTime(
                    '2026-12-18T09:00:00-03:00'
                )
            ).toBe(true);
        });

        it('should distinguish offset from canonical instant', () => {

            expect(
                isAvailabilityInstant(
                    '2026-12-18T09:00:00-03:00'
                )
            ).toBe(false);
        });

        it.each([
            '2026-12-18T09:00:00',
            '2026-02-30T09:00:00Z',
            '2026-12-18T24:00:00Z',
            '2026-12-18T09:00:00+19:00',
            '2026-12-18T09:00:00+18:01',
            '2026-12-18T09:00:00+03:60'
        ])('should reject invalid datetime %s', (value) => {

            expect(
                isAvailabilityOffsetDateTime(value)
            ).toBe(false);
        });
    });

    describe('Timezone conversion', () => {

        it('should validate Sao Paulo timezone', () => {

            expect(
                isValidAvailabilityTimeZone(
                    'America/Sao_Paulo'
                )
            ).toBe(true);
        });

        it('should reject invalid timezone', () => {

            expect(
                isValidAvailabilityTimeZone(
                    'Invalid/Timezone'
                )
            ).toBe(false);
        });

        it('should convert Sao Paulo local time to UTC', () => {

            expect(
                availabilityLocalDateTimeToInstant(
                    '2026-12-18T09:00',
                    'America/Sao_Paulo'
                )
            ).toBe('2026-12-18T12:00:00.000Z');
        });

        it('should convert UTC to Sao Paulo local time', () => {

            expect(
                instantToAvailabilityLocalDateTime(
                    '2026-12-18T12:00:00Z',
                    'America/Sao_Paulo'
                )
            ).toBe('2026-12-18T09:00:00');
        });

        it('should support fractional-hour timezones', () => {

            expect(
                availabilityLocalDateTimeToInstant(
                    '2026-12-18T09:00',
                    'Asia/Kathmandu'
                )
            ).toBe('2026-12-18T03:15:00.000Z');
        });

        it('should preserve seconds during conversion', () => {

            expect(
                availabilityLocalDateTimeToInstant(
                    '2026-12-18T09:00:30',
                    'America/Sao_Paulo'
                )
            ).toBe('2026-12-18T12:00:30.000Z');
        });

        it('should reject nonexistent DST time', () => {

            expect(() =>
                availabilityLocalDateTimeToInstant(
                    '2026-03-08T02:30',
                    'America/New_York'
                )
            ).toThrow(/não existe/);
        });

        it('should reject ambiguous DST time', () => {

            expect(() =>
                availabilityLocalDateTimeToInstant(
                    '2026-11-01T01:30',
                    'America/New_York'
                )
            ).toThrow(/ambíguo/);
        });

        it('should reject invalid local date', () => {

            expect(() =>
                availabilityLocalDateTimeToInstant(
                    '2026-02-30T09:00',
                    'America/Sao_Paulo'
                )
            ).toThrow();
        });

        it('should reject invalid timezone conversion', () => {

            expect(() =>
                availabilityLocalDateTimeToInstant(
                    '2026-12-18T09:00',
                    'Invalid/Timezone'
                )
            ).toThrow();
        });

        it('should resolve date in establishment timezone', () => {

            expect(
                currentAvailabilityLocalDate(
                    'America/Sao_Paulo',
                    Date.parse('2026-12-18T01:00:00Z')
                )
            ).toBe('2026-12-17');
        });

        it('should format instant in establishment timezone', () => {

            const formatted: string =
                formatAvailabilityInstant(
                    '2026-12-18T12:00:00Z',
                    'America/Sao_Paulo'
                );

            expect(formatted).toContain('18/12/2026');
            expect(formatted).toContain('09:00');
        });
    });
});
