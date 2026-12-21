import { describe, expect, it } from 'vitest';
import { bookingFor, requestFor, OTHER_KEY } from '../tests/authenticated-customer-booking.fixture';
import { validateAuthenticatedBookingRequest, validateAuthenticatedBookingResult } from './authenticated-customer-booking.validator';

describe('Authenticated customer booking validators',()=>{
  it('whitelists the five request fields, never sending OTP or tenant identifiers',()=>{
    const request=requestFor();const extended={...request,verificationToken:'ignored',tenantId:OTHER_KEY};
    expect(validateAuthenticatedBookingRequest(extended)).toEqual(request);
  });
  it('normalizes a Brazilian telephone with formatting',()=>{
    expect(validateAuthenticatedBookingRequest({...requestFor(),phone:' +55 (11) 99999-9999 '}).phone).toBe('+5511999999999');
  });
  it('permits no telephone for a customer with an existing relationship',()=>{
    expect(validateAuthenticatedBookingRequest({...requestFor(),phone:null}).phone).toBe(null);
  });
  it('rejects malformed telephone and raw values over 30 characters',()=>{
    expect(()=>validateAuthenticatedBookingRequest({...requestFor(),phone:'abc'})).toThrow();
    expect(()=>validateAuthenticatedBookingRequest({...requestFor(),phone:'-'.repeat(31)})).toThrow();
    expect(()=>validateAuthenticatedBookingRequest({...requestFor(),phone:'()'})).toThrow();
  });
  it('normalizes optional message and rejects an excessive one',()=>{
    expect(validateAuthenticatedBookingRequest({...requestFor(),customerMessage:'   '}).customerMessage).toBe(null);
    expect(()=>validateAuthenticatedBookingRequest({...requestFor(),customerMessage:'a'.repeat(1001)})).toThrow();
  });
  it('rejects invalid service and professional identifiers',()=>{
    expect(()=>validateAuthenticatedBookingRequest({...requestFor(),serviceId:'../services'})).toThrow();
    expect(()=>validateAuthenticatedBookingRequest({...requestFor(),professionalId:'00000000-0000-0000-0000-000000000000'})).toThrow();
  });
  it('rejects an invalid instant',()=>{
    expect(()=>validateAuthenticatedBookingRequest({...requestFor(),start:'2026-02-30T10:00:00Z'})).toThrow();
  });
  it('accepts only the 201 and false creation contract',()=>{
    const body=requestFor(),booking=bookingFor(body);
    expect(validateAuthenticatedBookingResult(booking,body,201,'false')).toEqual({booking,replayed:false});
    expect(()=>validateAuthenticatedBookingResult(booking,body,201,'true')).toThrow();
  });
  it('accepts only the 200 and true replay contract',()=>{
    const body=requestFor(),booking=bookingFor(body);
    expect(validateAuthenticatedBookingResult(booking,body,200,'true')).toEqual({booking,replayed:true});
    expect(()=>validateAuthenticatedBookingResult(booking,body,200,'false')).toThrow();
  });
  it('rejects missing header and unexpected successful status',()=>{
    const body=requestFor(),booking=bookingFor(body);
    expect(()=>validateAuthenticatedBookingResult(booking,body,201,null)).toThrow();
    expect(()=>validateAuthenticatedBookingResult(booking,body,202,'false')).toThrow();
  });
  it('rejects a receipt for another professional, service, or start',()=>{
    const body=requestFor(),booking=bookingFor(body);
    expect(()=>validateAuthenticatedBookingResult({...booking,professionalId:OTHER_KEY},body,201,'false')).toThrow();
    expect(()=>validateAuthenticatedBookingResult({...booking,serviceId:OTHER_KEY},body,201,'false')).toThrow();
    expect(()=>validateAuthenticatedBookingResult({...booking,start:booking.end},body,201,'false')).toThrow();
  });
  it('retains authoritative server price and status on a replay',()=>{
    const body=requestFor(),booking={...bookingFor(body),status:'CONFIRMED' as const,price:190,expiresAt:null};
    expect(validateAuthenticatedBookingResult(booking,body,200,'true').booking).toEqual(booking);
  });
});
