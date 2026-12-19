import { describe, it, expect } from 'vitest';
import { normalizeCustomer, normalizeCustomerPage, normalizeCustomerRequest, normalizeRecordNumber, customerLabel } from './customer.validator';

const customer = {
  id: '11111111-1111-4111-8111-111111111111', recordNumber: '17',
  fullName: 'Maria da Silva', phone: '11912345678', email: null, notes: null,
  createdAt: '2026-12-18T10:00:00Z', updatedAt: '2026-12-18T10:00:00Z'
};
describe('Customer validator', () => {
  it('formats the register without exposing the UUID', () => {
    const label = customerLabel(normalizeCustomer(customer));
    expect(label).toBe('000017 — Maria da Silva');
    expect(label).not.toContain(customer.id);
  });
  it('preserves numbers larger than the safe JS integer', () => {
    expect(normalizeRecordNumber('9223372036854775807')).toBe('9223372036854775807');
  });
  it.each([null, undefined, 1, '0', '001', '-1', '1.0', '9223372036854775808', '10000000000000000000'])('rejects bad record number %s', value => {
    expect(() => normalizeRecordNumber(value)).toThrow();
  });
  it('rejects a legacy DTO before migration', () => {
    expect(() => normalizeCustomer({ ...customer, recordNumber: null })).toThrow();
  });
  it('rejects invalid UUIDs', () => {
    expect(() => normalizeCustomer({ ...customer, id: '17' })).toThrow();
  });
  it('checks the Spring flat page', () => {
    const page = normalizeCustomerPage({ content: [customer], number: 0, size: 20, totalElements: 1, totalPages: 1 }, 0, 20);
    expect(page.content[0].recordNumber).toBe('17');
  });
  it('checks the nested Spring page', () => {
    expect(normalizeCustomerPage({ content: [], page: { number: 0, size: 20, totalElements: 0, totalPages: 0 } }, 0, 20).content).toEqual([]);
  });
  it('rejects wrong page', () => {
    expect(() => normalizeCustomerPage({ content: [customer], number: 1, size: 20, totalElements: 1, totalPages: 1 }, 0, 20)).toThrow();
  });
  it('rejects reused numbers within the tenant page', () => {
    expect(() => normalizeCustomerPage({ content: [customer, { ...customer, id: '22222222-2222-4222-8222-222222222222' }], number: 0, size: 20, totalElements: 2, totalPages: 1 }, 0, 20)).toThrow();
  });
  it('strips extra fields from requests and normalizes phone', () => {
    const request = normalizeCustomerRequest({ ...customer, fullName: ' Maria da Silva ', phone: '(11) 91234-5678' });
    expect(request).toEqual({ fullName: 'Maria da Silva', phone: '11912345678', email: null, notes: null });
  });
  it('rejects blank name, malformed phone and email', () => {
    expect(() => normalizeCustomerRequest({ ...customer, fullName: ' ' })).toThrow();
    expect(() => normalizeCustomerRequest({ ...customer, phone: '123' })).toThrow();
    expect(() => normalizeCustomerRequest({ ...customer, email: 'invalid' })).toThrow();
  });
});
