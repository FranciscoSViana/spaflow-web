import { describe, expect, it } from 'vitest';
import { AVAILABILITY, BOOKING, BOOKING_ID, CHALLENGE, CONTACT, CREDENTIAL, NEW_DATE, OTHER_BOOKING_ID, RANGE, RESCHEDULE_REQUEST, RESCHEDULE_RESPONSE, TODAY, TOKEN, ZONE } from '../booking-management/public-booking-management.fixture';
import { shiftPublicDate, validateAccessChallenge, validateAccessContact, validateAccessCredential, validateAccessToken, validateBookingDateRange, validateCancellationRequest, validateCancellationResponse, validateManagedBooking, validateRescheduleAvailability, validateRescheduleRequest, validateRescheduleResponse } from './public-booking-management.validator';

describe('Public booking management validators', () => {
  it('normalizes an email and accepts an international phone', () => {
    expect(validateAccessContact(' ANA@example.test ').contact).toBe(CONTACT);
    expect(validateAccessContact('+5511999999999').contact).toBe('+5511999999999');
  });
  it('rejects invalid or oversized contact', () => {
    for (const value of ['', '11999999999', 'ana@', 'a'.repeat(255)]) expect(() => validateAccessContact(value)).toThrow();
  });
  it('validates an opaque challenge and access credential', () => {
    expect(validateAccessChallenge(CHALLENGE)).toEqual(CHALLENGE);
    expect(validateAccessCredential(CREDENTIAL)).toEqual(CREDENTIAL);
    expect(validateAccessToken(TOKEN)).toBe(TOKEN);
  });
  it('rejects expired or unverified credentials', () => {
    expect(() => validateAccessChallenge({...CHALLENGE,expiresAt:'2000-01-01T00:00:00Z'})).toThrow();
    expect(() => validateAccessCredential({...CREDENTIAL,verified:false})).toThrow();
    expect(() => validateAccessCredential({...CREDENTIAL,expiresAt:'2000-01-01T00:00:00Z'})).toThrow();
    expect(() => validateAccessToken(TOKEN+'\r\n')).toThrow();
  });
  it('validates details and server-directed actions', () => {
    expect(validateManagedBooking(BOOKING,BOOKING_ID)).toEqual(BOOKING);
  });
  it('rejects foreign IDs, unsafe revisions and unknown status', () => {
    expect(() => validateManagedBooking(BOOKING,OTHER_BOOKING_ID)).toThrow();
    expect(() => validateManagedBooking({...BOOKING,scheduleRevision:Number.MAX_SAFE_INTEGER+1},BOOKING_ID)).toThrow();
    expect(() => validateManagedBooking({...BOOKING,status:'UNKNOWN'},BOOKING_ID)).toThrow();
  });
  it('rejects terminal booking with mutation actions', () => {
    expect(() => validateManagedBooking({...BOOKING,status:'CANCELLED'},BOOKING_ID)).toThrow();
    expect(validateManagedBooking({...BOOKING,status:'CANCELLED',actions:{canCancel:false,canReschedule:false}},BOOKING_ID).status).toBe('CANCELLED');
  });
  it('rejects malformed dates, timezone and currency', () => {
    expect(() => validateManagedBooking({...BOOKING,end:BOOKING.start},BOOKING_ID)).toThrow();
    expect(() => validateManagedBooking({...BOOKING,timezone:'wrong/Zone'},BOOKING_ID)).toThrow();
    expect(() => validateManagedBooking({...BOOKING,currency:'USD'},BOOKING_ID)).toThrow();
  });
  it('normalizes cancellation reason and validates cancellation result', () => {
    expect(validateCancellationRequest('  ')).toEqual({reason:null});
    expect(validateCancellationRequest(' Motivo ')).toEqual({reason:'Motivo'});
    expect(validateCancellationResponse({bookingId:BOOKING_ID,status:'CANCELLED',actions:{canCancel:false,canReschedule:false}},BOOKING_ID).status).toBe('CANCELLED');
  });
  it('rejects invalid cancellation reason or response', () => {
    expect(() => validateCancellationRequest('a'.repeat(501))).toThrow();
    expect(() => validateCancellationResponse(BOOKING,BOOKING_ID)).toThrow();
  });
  it('accepts seven inclusive days and date arithmetic across months', () => {
    expect(validateBookingDateRange(TODAY,shiftPublicDate(TODAY,6),ZONE)).toEqual({from:TODAY,to:shiftPublicDate(TODAY,6)});
    expect(shiftPublicDate('2026-12-31',1)).toBe('2027-01-01');
  });
  it('rejects past, reversed, eight-day and over-90-day ranges', () => {
    expect(() => validateBookingDateRange(shiftPublicDate(TODAY,-1),TODAY,ZONE)).toThrow();
    expect(() => validateBookingDateRange(NEW_DATE,TODAY,ZONE)).toThrow();
    expect(() => validateBookingDateRange(TODAY,shiftPublicDate(TODAY,7),ZONE)).toThrow();
    expect(() => validateBookingDateRange(shiftPublicDate(TODAY,91),shiftPublicDate(TODAY,91),ZONE)).toThrow();
  });
  it('validates availability against the exact booking revision and range', () => {
    expect(validateRescheduleAvailability(AVAILABILITY,BOOKING,RANGE)).toEqual(AVAILABILITY);
  });
  it('rejects a stale or cross-booking availability response', () => {
    expect(() => validateRescheduleAvailability({...AVAILABILITY,scheduleRevision:3},BOOKING,RANGE)).toThrow();
    expect(() => validateRescheduleAvailability({...AVAILABILITY,bookingId:OTHER_BOOKING_ID},BOOKING,RANGE)).toThrow();
    expect(() => validateRescheduleAvailability({...AVAILABILITY,currentStart:AVAILABILITY.days[0].slots[0].start},BOOKING,RANGE)).toThrow();
  });
  it('rejects missing days, wrong dates, duplicate slots and wrong duration', () => {
    const slot=AVAILABILITY.days[0].slots[0];
    expect(() => validateRescheduleAvailability({...AVAILABILITY,days:[]},BOOKING,RANGE)).toThrow();
    expect(() => validateRescheduleAvailability({...AVAILABILITY,days:[{date:TODAY,slots:[]}]},BOOKING,RANGE)).toThrow();
    expect(() => validateRescheduleAvailability({...AVAILABILITY,days:[{date:NEW_DATE,slots:[slot,slot]}]},BOOKING,RANGE)).toThrow();
    expect(() => validateRescheduleAvailability({...AVAILABILITY,durationMinutes:30},BOOKING,RANGE)).toThrow();
  });
  it('keeps the expected start and schedule revision in a reschedule request', () => {
    expect(validateRescheduleRequest(RESCHEDULE_REQUEST)).toEqual(RESCHEDULE_REQUEST);
    expect(() => validateRescheduleRequest({...RESCHEDULE_REQUEST,expectedScheduleRevision:-1})).toThrow();
    expect(() => validateRescheduleRequest({...RESCHEDULE_REQUEST,start:BOOKING.start})).toThrow();
  });
  it('accepts a validated idempotent response and rejects inconsistent revision or slot', () => {
    expect(validateRescheduleResponse({...RESCHEDULE_RESPONSE,replayed:true},BOOKING_ID,RESCHEDULE_REQUEST).replayed).toBe(true);
    expect(() => validateRescheduleResponse({...RESCHEDULE_RESPONSE,scheduleRevision:2},BOOKING_ID,RESCHEDULE_REQUEST)).toThrow();
    expect(() => validateRescheduleResponse({...RESCHEDULE_RESPONSE,start:BOOKING.start},BOOKING_ID,RESCHEDULE_REQUEST)).toThrow();
  });
});
