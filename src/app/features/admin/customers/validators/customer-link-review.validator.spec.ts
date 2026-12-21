import { describe, expect, it } from 'vitest';
import { normalizeCustomerLinkReview, normalizeLinkReviewReference } from './customer-link-review.validator';

describe('CustomerLinkReviewValidator', () => {
  const requestId = '11111111-1111-4111-8111-111111111111';
  const tenantId = '22222222-2222-4222-8222-222222222222';
  const pending = { requestId, tenantId, status: 'PENDING', createdAt: '2026-12-20T12:00:00.123456Z',
    expiresAt: '2026-12-20T13:00:00Z', reviewedAt: null };
  const validate = (value: unknown) => normalizeCustomerLinkReview(value, requestId, tenantId);
  it('normalizes the pasted reference', () => { expect(normalizeLinkReviewReference(' ABCDEFAB-1111-4111-8111-111111111111 ')).toBe('abcdefab-1111-4111-8111-111111111111'); });
  it('rejects malformed and nil references', () => {
    expect(() => normalizeLinkReviewReference('../approve')).toThrow();
    expect(() => normalizeLinkReviewReference('00000000-0000-0000-0000-000000000000')).toThrow();
  });
  it('accepts pending requests', () => { expect(validate(pending)).toEqual(pending); });
  it('accepts approved and rejected requests with review date', () => {
    for (const status of ['APPROVED', 'REJECTED']) expect(validate({ ...pending, status, reviewedAt: '2026-12-20T12:30:00Z' }).status).toBe(status);
  });
  it('accepts cancelled and expired requests without review date', () => {
    for (const status of ['CANCELLED', 'EXPIRED']) expect(validate({ ...pending, status }).status).toBe(status);
  });
  it('rejects a different tenant or request', () => {
    expect(() => validate({ ...pending, tenantId: requestId })).toThrow();
    expect(() => validate({ ...pending, requestId: tenantId })).toThrow();
  });
  it('rejects unknown states and malformed response', () => {
    expect(() => validate({ ...pending, status: 'LINKED' })).toThrow();
    expect(() => validate([])).toThrow();
  });
  it('rejects invalid and impossible dates', () => {
    expect(() => validate({ ...pending, createdAt: '2026-02-30T12:00:00Z' })).toThrow();
    expect(() => validate({ ...pending, expiresAt: pending.createdAt })).toThrow();
  });
  it('rejects inconsistent review timestamps', () => {
    expect(() => validate({ ...pending, status: 'APPROVED' })).toThrow();
    expect(() => validate({ ...pending, reviewedAt: pending.createdAt })).toThrow();
    expect(() => validate({ ...pending, status: 'REJECTED', reviewedAt: pending.expiresAt })).toThrow();
  });
});
