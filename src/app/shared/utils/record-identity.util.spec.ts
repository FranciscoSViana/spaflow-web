import { describe, expect, it } from 'vitest';
import { isOptionalRecordIdentity, isOptionalRecordNumber, recordIdentityLabel, freezeRecordIdentity } from './record-identity.util';
import { isAccessUser } from '../../features/access/validators/access-response.validator';
import { isSupportGrant } from '../../features/access/validators/support-grant.validator';
import { isPlatformAuditEvent } from '../../features/platform/monitoring/validators/platform-monitoring.validator';
import {
    normalizeBookingStatusHistoryList, normalizeBookingRescheduleHistoryList
} from '../../features/admin/bookings/validators/booking-response.validator';

const id = '11111111-1111-4111-8111-111111111111';
const actor = '22222222-2222-4222-8222-222222222222';
const tenant = '33333333-3333-4333-8333-333333333333';
const other = '44444444-4444-4444-8444-444444444444';
const identity = { recordNumber: '9223372036854775807', name: 'Ana Oliveira' };
const status = {
    id, bookingId: other, tenantId: tenant, previousStatus: null,
    newStatus: 'PENDING_CONFIRMATION', actorType: 'ADMIN_USER',
    actorCustomerId: null, changedBy: actor, reason: null,
    changedAt: '2030-01-10T11:00:00Z', bookingRecordNumber: '7', actorIdentity: identity
};
const reschedule = {
    id, bookingId: other, previousStart: '2030-01-10T12:00:00Z',
    previousEnd: '2030-01-10T13:00:00Z', newStart: '2030-01-10T14:00:00Z',
    newEnd: '2030-01-10T15:00:00Z', changedAt: '2030-01-10T11:00:00Z',
    changedBy: actor, actorType: 'ADMIN_USER', actorCustomerId: null,
    reason: 'Ajuste de agenda', bookingRecordNumber: '7', actorIdentity: identity
};
const user = {
    id: actor, fullName: 'Ana Oliveira', email: 'ana@example.test',
    userStatus: 'ACTIVE', emailVerified: true, membershipStatus: 'ACTIVE',
    membershipRole: 'TENANT_OWNER', recordNumber: '2'
};
const grant = {
    id, userId: actor, tenantId: tenant, grantedBy: other, reason: 'Suporte',
    createdAt: '2030-01-01T10:00:00Z', expiresAt: '2030-01-01T11:00:00Z',
    revokedAt: null, status: 'ACTIVE', permissionCodes: ['tenant.bookings.read'],
    recordNumber: '7', userIdentity: identity, tenantIdentity: null, grantedByIdentity: null
};
const audit = {
    id, source: 'ACCESS', actorUserId: actor, targetUserId: null, tenantId: tenant,
    action: 'SUPPORT_GRANT_REVOKED', outcome: null, createdAt: '2030-01-01T10:00:00Z',
    actorIdentity: identity, targetIdentity: null, tenantIdentity: { recordNumber: '1', name: 'Spa' }
};

describe('RecordIdentity integration', () => {
    it('formats bigint records without numeric precision loss', () => {
        expect(recordIdentityLabel(identity)).toBe('9223372036854775807 — Ana Oliveira');
        expect(recordIdentityLabel({ recordNumber: '12', name: 'Ana Oliveira' })).toBe('000012 — Ana Oliveira');
    });
    it('admits absent or withheld display metadata', () => {
        expect(isOptionalRecordNumber(null)).toBe(true);
        expect(isOptionalRecordIdentity(undefined)).toBe(true);
        expect(recordIdentityLabel(null)).toBe('Identificação indisponível');
        expect(recordIdentityLabel({ recordNumber: null, name: 'Ana' })).toBe('Ana');
    });
    it('rejects malformed and overflowing metadata', () => {
        for (const value of [0, '0', '01', '9223372036854775808', id]) {
            expect(isOptionalRecordNumber(value)).toBe(false);
            expect(isOptionalRecordIdentity({ recordNumber: value, name: 'Ana' })).toBe(false);
        }
        expect(isOptionalRecordIdentity({ recordNumber: '1', name: ' ' })).toBe(false);
    });
    it('copies and freezes authorized identities', () => {
        const frozen = freezeRecordIdentity(identity);
        expect(frozen).toEqual(identity);
        expect(frozen).not.toBe(identity);
        expect(Object.isFrozen(frozen)).toBe(true);
    });
    it('validates new access user numbers and legacy users', () => {
        expect(isAccessUser(user)).toBe(true);
        expect(isAccessUser({ ...user, recordNumber: undefined })).toBe(true);
        expect(isAccessUser({ ...user, recordNumber: 2 })).toBe(false);
    });
    it('rejects malformed support grant identities and retains valid metadata', () => {
        expect(isSupportGrant(grant)).toBe(true);
        expect(isSupportGrant({ ...grant, grantedByIdentity: { recordNumber: '01', name: 'X' } })).toBe(false);
    });
    it('rejects an audit identity without a corresponding identifier', () => {
        expect(isPlatformAuditEvent(audit)).toBe(true);
        expect(isPlatformAuditEvent({ ...audit, targetIdentity: identity })).toBe(false);
    });
    it('retains and freezes authorized status history metadata', () => {
        const result = normalizeBookingStatusHistoryList([status], tenant, other);
        expect(result[0].actorIdentity).toEqual(identity);
        expect(result[0].bookingRecordNumber).toBe('7');
        expect(Object.isFrozen(result[0].actorIdentity)).toBe(true);
    });
    it('rejects fabricated system identities in booking history', () => {
        expect(() => normalizeBookingStatusHistoryList([{ ...status, actorType: 'SYSTEM', changedBy: null }], tenant, other)).toThrow();
    });
    it('preserves reschedule history, including backend order', () => {
        const second = { ...reschedule, id: actor, actorIdentity: null };
        expect(normalizeBookingRescheduleHistoryList([reschedule, second], other)).toEqual([reschedule, second]);
        expect(normalizeBookingRescheduleHistoryList([], other)).toEqual([]);
    });
    it('rejects mismatched and duplicate reschedule records', () => {
        expect(() => normalizeBookingRescheduleHistoryList([reschedule], id)).toThrow();
        expect(() => normalizeBookingRescheduleHistoryList([reschedule, reschedule], other)).toThrow();
    });
    it('rejects invalid intervals and invalid actors in reschedule history', () => {
        expect(() => normalizeBookingRescheduleHistoryList([{ ...reschedule, previousEnd: reschedule.previousStart }], other)).toThrow();
        expect(() => normalizeBookingRescheduleHistoryList([{ ...reschedule, changedBy: null }], other)).toThrow();
    });
});
