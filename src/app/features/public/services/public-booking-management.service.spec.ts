import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import { AVAILABILITY, BOOKING, BOOKING_ID, CHALLENGE, CONTACT, CREDENTIAL, KEY, OTHER_BOOKING_ID, RANGE, RESCHEDULE_REQUEST, RESCHEDULE_RESPONSE, SLUG, TOKEN, VERIFICATION_ID } from '../booking-management/public-booking-management.fixture';
import { PublicBookingManagementService } from './public-booking-management.service';

describe('PublicBookingManagementService', () => {
  let api: PublicBookingManagementService;
  let http: HttpTestingController;
  const base=environment.apiUrl+'/public/'+SLUG+'/bookings/'+BOOKING_ID;
  const verification=base+'/access-verifications';
  beforeEach(() => {
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    api=TestBed.inject(PublicBookingManagementService);http=TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('requests an access challenge without authorization', async () => {
    const p=firstValueFrom(api.requestAccess(SLUG,BOOKING_ID,CONTACT));
    const r=http.expectOne(verification);
    expect(r.request.method).toBe('POST');expect(r.request.body).toEqual({contact:CONTACT});
    expect(r.request.headers.has('Authorization')).toBe(false);
    r.flush(CHALLENGE,{status:202,statusText:'Accepted'});
    expect(await p).toEqual(CHALLENGE);
  });
  it('verifies an OTP under the booking and verification IDs', async () => {
    const p=firstValueFrom(api.verifyAccess(SLUG,BOOKING_ID,VERIFICATION_ID,'001234'));
    const r=http.expectOne(verification+'/'+VERIFICATION_ID+'/verify');
    expect(r.request.body).toEqual({code:'001234'});expect(r.request.headers.has('Authorization')).toBe(false);
    r.flush(CREDENTIAL);expect(await p).toEqual(CREDENTIAL);
  });
  it('resends with the verified contact in body only', async () => {
    const p=firstValueFrom(api.resendAccess(SLUG,BOOKING_ID,VERIFICATION_ID,CONTACT));
    const r=http.expectOne(verification+'/'+VERIFICATION_ID+'/resend');
    expect(r.request.body).toEqual({contact:CONTACT});
    expect(r.request.params.keys()).toEqual([]);expect(r.request.headers.has('Authorization')).toBe(false);
    r.flush(null,{status:202,statusText:'Accepted'});expect(await p).toBeUndefined();
  });
  it('consults a booking with the specific bearer and no token in URL', async () => {
    const p=firstValueFrom(api.find(SLUG,BOOKING_ID,TOKEN));
    const r=http.expectOne(base);
    expect(r.request.method).toBe('GET');expect(r.request.headers.get('Authorization')).toBe('Bearer '+TOKEN);
    expect(r.request.params.keys()).toEqual([]);r.flush(BOOKING);expect(await p).toEqual(BOOKING);
  });
  it('consults availability with from/to and the same booking-scoped bearer', async () => {
    const p=firstValueFrom(api.availability(SLUG,BOOKING,TOKEN,RANGE));
    const r=http.expectOne(base+'/availability?from='+RANGE.from+'&to='+RANGE.to);
    expect(r.request.method).toBe('GET');expect(r.request.headers.get('Authorization')).toBe('Bearer '+TOKEN);
    r.flush(AVAILABILITY);expect(await p).toEqual(AVAILABILITY);
  });
  it('cancels with reason and no invented idempotency header', async () => {
    const p=firstValueFrom(api.cancel(SLUG,BOOKING_ID,TOKEN,' Motivo '));
    const r=http.expectOne(base+'/cancel');
    expect(r.request.method).toBe('POST');expect(r.request.body).toEqual({reason:'Motivo'});
    expect(r.request.headers.get('Authorization')).toBe('Bearer '+TOKEN);expect(r.request.headers.has('Idempotency-Key')).toBe(false);
    r.flush({bookingId:BOOKING_ID,status:'CANCELLED',actions:{canCancel:false,canReschedule:false}});
    expect((await p).status).toBe('CANCELLED');
  });
  it('sends reschedule key and expected revision and start', async () => {
    const p=firstValueFrom(api.reschedule(SLUG,BOOKING_ID,TOKEN,KEY,RESCHEDULE_REQUEST));
    const r=http.expectOne(base+'/reschedule');
    expect(r.request.body).toEqual(RESCHEDULE_REQUEST);
    expect(r.request.headers.get('Authorization')).toBe('Bearer '+TOKEN);
    expect(r.request.headers.get('Idempotency-Key')).toBe(KEY);
    r.flush(RESCHEDULE_RESPONSE);expect(await p).toEqual(RESCHEDULE_RESPONSE);
  });
  it('rejects a cross-booking response', async () => {
    const p=firstValueFrom(api.find(SLUG,BOOKING_ID,TOKEN));
    const r=http.expectOne(base);r.flush({...BOOKING,bookingId:OTHER_BOOKING_ID});
    await expect(p).rejects.toThrow();
  });
  it('rejects malformed identifiers or bearer before HTTP', async () => {
    await expect(firstValueFrom(api.find('../admin',BOOKING_ID,TOKEN))).rejects.toThrow();
    await expect(firstValueFrom(api.find(SLUG,'invalid',TOKEN))).rejects.toThrow();
    await expect(firstValueFrom(api.find(SLUG,BOOKING_ID,'invalid'))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('does not automatically retry a mutation after transport failure', async () => {
    const p=firstValueFrom(api.reschedule(SLUG,BOOKING_ID,TOKEN,KEY,RESCHEDULE_REQUEST));
    const r=http.expectOne(base+'/reschedule');r.error(new ProgressEvent('error'));
    await expect(p).rejects.toBeTruthy();http.expectNone(()=>true);
  });
});
