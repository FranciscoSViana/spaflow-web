import { describe, expect, it } from 'vitest';
import { CreatePublicBookingRequest, StartPublicVerificationRequest } from '../models/public-booking.model';
import { validateBookingInstant, validateBookingResponse, validateContact, validateCreateBooking, validateOtp, validateStartVerification, validateVerifiedContact } from './public-booking.validator';

const contact: StartPublicVerificationRequest = { fullName:' Ana Teste ', email:'ana@example.test', phone:'+5511999999999', channel:'EMAIL' };
const token = 'A'.repeat(43);
const id = '11111111-1111-4111-8111-111111111111';
const professional = '22222222-2222-4222-8222-222222222222';
const bookingId = '33333333-3333-4333-8333-333333333333';
const start = '2099-01-02T12:00:00Z';
const expiresAt = '2099-01-01T00:00:00Z';
const request: CreatePublicBookingRequest = { verificationToken:token, serviceId:id, professionalId:professional, start, customerMessage:null };
const response = { bookingId, serviceId:id, professionalId:professional, serviceName:'Massagem',
  start, end:'2099-01-02T13:00:00Z', status:'PENDING_CONFIRMATION', price:180, expiresAt };

describe('PublicBookingValidator', () => {
  it('normalizes a valid contact', () => expect(validateContact(contact).fullName).toBe('Ana Teste'));
  it('accepts SMS as explicit channel', () => expect(validateContact({...contact, channel:'SMS'}).channel).toBe('SMS'));
  it('rejects blank name and invalid email', () => {
    expect(() => validateContact({...contact,fullName:' '})).toThrow();
    expect(() => validateContact({...contact,email:'invalid'})).toThrow();
  });
  it('rejects a non-E164 phone and long name', () => {
    expect(() => validateContact({...contact,phone:'11999999999'})).toThrow();
    expect(() => validateContact({...contact,fullName:'a'.repeat(151)})).toThrow();
  });
  it('accepts six digits including leading zeros', () => expect(validateOtp('001234')).toBe('001234'));
  it('rejects malformed codes', () => {
    for (const value of ['12345','1234567','abcdef',' 123456']) expect(() => validateOtp(value)).toThrow();
  });
  it('validates the OTP start response', () => expect(validateStartVerification({verificationId:id,channel:'EMAIL',expiresAt},'EMAIL').verificationId).toBe(id));
  it('rejects mismatched channel and invalid verification ID', () => {
    expect(() => validateStartVerification({verificationId:id,channel:'SMS',expiresAt},'EMAIL')).toThrow();
    expect(() => validateStartVerification({verificationId:'bad',channel:'EMAIL',expiresAt},'EMAIL')).toThrow();
  });
  it('rejects expired OTP start responses', () => expect(() => validateStartVerification({verificationId:id,channel:'EMAIL',expiresAt:'2000-01-01T00:00:00Z'},'EMAIL')).toThrow());
  it('validates the verified token', () => expect(validateVerifiedContact({verified:true,verificationToken:token,tokenExpiresAt:expiresAt}).verificationToken).toBe(token));
  it('rejects unverified and malformed verification tokens', () => {
    expect(() => validateVerifiedContact({verified:false,verificationToken:token,tokenExpiresAt:expiresAt})).toThrow();
    expect(() => validateVerifiedContact({verified:true,verificationToken:'bad',tokenExpiresAt:expiresAt})).toThrow();
  });
  it('rejects expired verification tokens', () => expect(() => validateVerifiedContact({verified:true,verificationToken:token,tokenExpiresAt:'2000-01-01T00:00:00Z'})).toThrow());
  it('validates the exact booking request', () => expect(validateCreateBooking(request)).toEqual(request));
  it('rejects oversized messages and malformed identifiers', () => {
    expect(() => validateCreateBooking({...request,customerMessage:'x'.repeat(1001)})).toThrow();
    expect(() => validateCreateBooking({...request,professionalId:'bad'})).toThrow();
  });
  it('rejects invalid calendar dates and times', () => {
    for (const value of ['2099-02-30T12:00:00Z','2099-01-01T24:00:00Z','2099-01-01T12:00:00']) expect(() => validateBookingInstant(value)).toThrow();
  });
  it('validates a booking receipt without deriving display status', () => expect(validateBookingResponse(response,request)).toEqual(response));
  it('accepts a replayed booking whose state has changed', () => expect(validateBookingResponse({...response,status:'EXPIRED',expiresAt:null},request).status).toBe('EXPIRED'));
  it('rejects a mismatched slot, service and professional', () => {
    for (const row of [{...response,start:'2099-01-02T11:00:00Z'}, {...response,serviceId:professional}, {...response,professionalId:id}]) {
      expect(() => validateBookingResponse(row,request)).toThrow();
    }
  });
  it('rejects invalid receipt status, price and interval', () => {
    for (const row of [{...response,status:'UNKNOWN'},{...response,price:-1},{...response,end:start},{...response,expiresAt:null}]) {
      expect(() => validateBookingResponse(row,request)).toThrow();
    }
  });
});
