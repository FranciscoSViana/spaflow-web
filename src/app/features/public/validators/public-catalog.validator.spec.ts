import { describe, expect, it } from 'vitest';
import { validatePublicDate, validatePublicId, validatePublicProfessionals, validatePublicServices, validatePublicSlots, validatePublicSlug, validatePublicTenant, tenantDate } from './public-catalog.validator';
import { OTHER_SERVICE_ID, PROFESSIONAL, SERVICE, SERVICE_ID, TENANT } from '../tests/public-catalog.fixture';

describe('Public catalog response validation', () => {
  it('validates the exact tenant and timezone', () => expect(validatePublicTenant(TENANT, TENANT.slug)).toEqual(TENANT));
  it('rejects a different tenant', () => expect(() => validatePublicTenant(TENANT, 'outro-spa')).toThrow());
  it('rejects invalid timezone', () => expect(() => validatePublicTenant({...TENANT,timezone:'invalid-zone'},TENANT.slug)).toThrow());
  it('rejects malformed slugs', () => { for(const slug of ['','../admin','a/b','a%2Fb']) expect(() => validatePublicSlug(slug)).toThrow(); });
  it('rejects nil identifiers', () => expect(() => validatePublicId('00000000-0000-0000-0000-000000000000')).toThrow());
  it('accepts empty services', () => expect(validatePublicServices([])).toEqual([]));
  it('validates service data', () => expect(validatePublicServices([SERVICE])).toEqual([SERVICE]));
  it('rejects a negative price', () => expect(() => validatePublicServices([{...SERVICE,price:-1}])).toThrow());
  it('rejects duplicate services', () => expect(() => validatePublicServices([SERVICE,SERVICE])).toThrow());
  it('rejects zero duration', () => expect(() => validatePublicServices([{...SERVICE,durationMinutes:0}])).toThrow());
  it('validates professional data for the selected service', () => expect(validatePublicProfessionals([PROFESSIONAL],SERVICE_ID)).toEqual([PROFESSIONAL]));
  it('rejects professionals from another service', () => expect(() => validatePublicProfessionals([PROFESSIONAL],OTHER_SERVICE_ID)).toThrow());
  it('rejects invalid calendar dates', () => expect(() => validatePublicDate('2026-02-30')).toThrow());
  it('uses the establishment rather than the browser date', () => expect(tenantDate(new Date('2026-12-20T01:00:00Z'),TENANT.timezone)).toBe('2026-12-19'));
  const slot = { start:'2026-12-19T09:00:00-03:00', end:'2026-12-19T10:00:00-03:00' };
  it('validates offset timestamps on the requested local date', () => expect(validatePublicSlots([slot],'2026-12-19',TENANT.timezone)).toEqual([slot]));
  it('rejects inverted slots', () => expect(() => validatePublicSlots([{start:slot.end,end:slot.start}],'2026-12-19',TENANT.timezone)).toThrow());
  it('rejects slots outside the requested date', () => expect(() => validatePublicSlots([slot],'2026-12-20',TENANT.timezone)).toThrow());
  it('rejects duplicate slots', () => expect(() => validatePublicSlots([slot,slot],'2026-12-19',TENANT.timezone)).toThrow());
});
