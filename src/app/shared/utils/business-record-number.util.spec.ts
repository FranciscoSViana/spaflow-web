import { describe, it, expect } from 'vitest';
import { businessRecordLabel, formatBusinessRecordNumber, isBusinessRecordNumber, normalizeBusinessRecordFilter } from './business-record-number.util';

describe('business record number', () => {
    it('preserves full BIGINT precision', () => {
        expect(isBusinessRecordNumber('9223372036854775807')).toBe(true);
        expect(formatBusinessRecordNumber('9223372036854775807')).toBe('9223372036854775807');
        expect(isBusinessRecordNumber('9223372036854775808')).toBe(false);
    });

    it('pads short registrations and removes input display padding', () => {
        expect(businessRecordLabel('17', 'Maria Santos')).toBe('000017 — Maria Santos');
        expect(normalizeBusinessRecordFilter('000017')).toBe('17');
    });

    it('never uses technical identifiers, invalid values or zero as registration', () => {
        for (const value of [null, undefined, 1, '0', '-1', '1e3', '0001', '11111111-1111-4111-8111-111111111111']) {
            expect(isBusinessRecordNumber(value)).toBe(false);
            expect(formatBusinessRecordNumber(value)).toBe('Registro indisponível');
        }
        expect(businessRecordLabel(undefined, 'Maria Santos')).toBe('Maria Santos');
        expect(() => normalizeBusinessRecordFilter('000000')).toThrow();
    });
});
