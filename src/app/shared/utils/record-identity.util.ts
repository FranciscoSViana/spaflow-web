import { RecordIdentity } from '../models/record-identity.model';
import { businessRecordLabel, isBusinessRecordNumber } from './business-record-number.util';

/** Compatibility with old responses and with identities withheld by the backend. */
export function isOptionalRecordNumber(value: unknown): value is string | null | undefined {
    return value == null || isBusinessRecordNumber(value);
}

export function isOptionalRecordIdentity(value: unknown): value is RecordIdentity | null | undefined {
    if (value == null) { return true; }
    if (typeof value !== 'object' || Array.isArray(value)) { return false; }
    const identity = value as Record<string, unknown>;
    return (identity['recordNumber'] === null || isBusinessRecordNumber(identity['recordNumber']))
        && typeof identity['name'] === 'string'
        && identity['name'].trim().length > 0
        && identity['name'].length <= 500;
}

/** Preserve absence (including omission from legacy contracts), and freeze enriched data. */
export function freezeRecordIdentity(value: RecordIdentity | null | undefined): RecordIdentity | null | undefined {
    if (value == null) { return value; }
    return Object.freeze({ recordNumber: value.recordNumber, name: value.name });
}

export function recordIdentityLabel(value: RecordIdentity | null | undefined, fallback = 'Identificação indisponível'): string {
    return value && isOptionalRecordIdentity(value)
        ? businessRecordLabel(value.recordNumber, value.name)
        : fallback;
}
