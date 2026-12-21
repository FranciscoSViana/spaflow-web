import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import { CreatePublicBookingRequest, StartPublicVerificationRequest } from '../models/public-booking.model';
import { PublicBookingService } from './public-booking.service';

describe('PublicBookingService', () => {
  let api: PublicBookingService;
  let http: HttpTestingController;
  const slug = 'spa-da-lu';
  const base = environment.apiUrl + '/public/' + slug;
  const id = '11111111-1111-4111-8111-111111111111';
  const professional = '22222222-2222-4222-8222-222222222222';
  const bookingId = '33333333-3333-4333-8333-333333333333';
  const key = '44444444-4444-4444-8444-444444444444';
  const token = 'A'.repeat(43);
  const expiresAt = '2099-01-01T00:00:00Z';
  const contact: StartPublicVerificationRequest = {fullName:'Ana',email:'ana@example.test',phone:'+5511999999999',channel:'EMAIL'};
  const request: CreatePublicBookingRequest = {verificationToken:token,serviceId:id,professionalId:professional,start:'2099-01-02T12:00:00Z',customerMessage:null};
  const receipt = {bookingId,serviceId:id,professionalId:professional,serviceName:'Massagem',start:request.start,end:'2099-01-02T13:00:00Z',status:'PENDING_CONFIRMATION',price:180,expiresAt};
  beforeEach(() => {
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    api=TestBed.inject(PublicBookingService);http=TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('starts verification with exact body and no bearer token', async () => {
    const p=firstValueFrom(api.start(slug,contact));
    const r=http.expectOne(base+'/customer-verifications');
    expect(r.request.method).toBe('POST');expect(r.request.body).toEqual(contact);
    expect(r.request.headers.has('Authorization')).toBe(false);
    r.flush({verificationId:id,channel:'EMAIL',expiresAt},{status:202,statusText:'Accepted'});
    expect((await p).verificationId).toBe(id);
  });
  it('verifies by slug and opaque verification ID', async () => {
    const p=firstValueFrom(api.verify(slug,id,'001234'));
    const r=http.expectOne(base+'/customer-verifications/'+id+'/verify');
    expect(r.request.method).toBe('POST');expect(r.request.body).toEqual({code:'001234'});
    r.flush({verified:true,verificationToken:token,tokenExpiresAt:expiresAt});
    expect((await p).verificationToken).toBe(token);
  });
  it('resends without putting contact data in the URL or body', async () => {
    const p=firstValueFrom(api.resend(slug,id));
    const r=http.expectOne(base+'/customer-verifications/'+id+'/resend');
    expect(r.request.method).toBe('POST');expect(r.request.body).toBeNull();
    r.flush(null,{status:202,statusText:'Accepted'});
    expect(await p).toBeUndefined();
  });
  it('creates a booking using the explicit idempotency key', async () => {
    const p=firstValueFrom(api.create(slug,key,request));
    const r=http.expectOne(base+'/bookings');
    expect(r.request.method).toBe('POST');expect(r.request.body).toEqual(request);
    expect(r.request.headers.get('Idempotency-Key')).toBe(key);
    expect(r.request.headers.has('Authorization')).toBe(false);
    r.flush(receipt,{status:201,statusText:'Created'});
    expect((await p).bookingId).toBe(bookingId);
  });
  it('accepts the replay response with status 200', async () => {
    const p=firstValueFrom(api.create(slug,key,request));
    const r=http.expectOne(base+'/bookings');expect(r.request.headers.get('Idempotency-Key')).toBe(key);
    r.flush(receipt);expect((await p).bookingId).toBe(bookingId);
  });
  it('rejects an invalid slug before network access', async () => {
    await expect(firstValueFrom(api.start('../admin',contact))).rejects.toThrow();http.expectNone(()=>true);
  });
  it('rejects malformed OTP and idempotency key before network access', async () => {
    await expect(firstValueFrom(api.verify(slug,id,'invalid'))).rejects.toThrow();
    await expect(firstValueFrom(api.create(slug,'bad',request))).rejects.toThrow();http.expectNone(()=>true);
  });
  it('rejects a malformed receipt without automatically sending again', async () => {
    const p=firstValueFrom(api.create(slug,key,request));const rejected=expect(p).rejects.toThrow();
    http.expectOne(base+'/bookings').flush({...receipt,professionalId:id},{status:201,statusText:'Created'});
    await rejected;http.expectNone(()=>true);
  });
  it('propagates a server conflict without automatic retry', async () => {
    const p=firstValueFrom(api.create(slug,key,request));const rejected=expect(p).rejects.toMatchObject({status:409});
    http.expectOne(base+'/bookings').flush(null,{status:409,statusText:'Conflict'});
    await rejected;http.expectNone(()=>true);
  });
});
