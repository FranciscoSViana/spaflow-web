import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/services/auth';
import { authInterceptor } from '../../../core/auth/interceptors/auth-interceptor';
import { AUTHENTICATION_CONTEXT } from '../../../core/auth/context/authentication-context';
import type { AuthenticatedUser, AuthenticationContext } from '../../../core/auth/models/auth';
import { PROFILE, USER, TENANT } from '../tests/customer-portal.fixture';
import { BOOKING_KEY, bookingFor, requestFor } from '../tests/authenticated-customer-booking.fixture';
import { AuthenticatedCustomerBookingService } from './authenticated-customer-booking.service';

describe('AuthenticatedCustomerBookingService',()=>{
  const url=environment.apiUrl+'/customer/spas/spa-da-lu/bookings';
  let api:AuthenticatedCustomerBookingService,http:HttpTestingController;
  let user:AuthenticatedUser|null,generation:number;
  const auth={
    user:(context:AuthenticationContext)=>context==='CUSTOMER'?user:null,
    generation:(context:AuthenticationContext)=>context==='CUSTOMER'?generation:0,
    busy:()=>false,
    isAuthenticated:(context:AuthenticationContext)=>context==='CUSTOMER'&&!!user,
    getAccessToken:(context:AuthenticationContext)=>context==='CUSTOMER'&&user?'customer-token':'different-context-token'
  };
  const key=USER+':1';
  beforeEach(()=>{
    user={userId:USER,tenantId:null,context:'CUSTOMER',role:'CUSTOMER',fullName:PROFILE.fullName,email:PROFILE.email};
    generation=1;
    TestBed.configureTestingModule({providers:[provideRouter([]),provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),{provide:AuthService,useValue:auth}]});
    api=TestBed.inject(AuthenticatedCustomerBookingService);http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  it('posts only the body contract using the real CUSTOMER interceptor and UUID idempotency key',async()=>{
    const body=requestFor();const result=firstValueFrom(api.create('spa-da-lu',BOOKING_KEY,body,key));
    const req=http.expectOne(url);
    expect(req.request.method).toBe('POST');expect(req.request.context.get(AUTHENTICATION_CONTEXT)).toBe('CUSTOMER');
    expect(req.request.headers.get('Authorization')).toBe('Bearer customer-token');
    expect(req.request.headers.get('Idempotency-Key')).toBe(BOOKING_KEY);
    expect(req.request.params.keys()).toEqual([]);expect(req.request.body).toEqual(body);
    req.flush(bookingFor(body),{status:201,statusText:'Created',headers:{'Idempotency-Replayed':'false'}});
    expect((await result).replayed).toBe(false);
  });
  it('accepts a 200 replay with the same key and payload',async()=>{
    const body=requestFor();const result=firstValueFrom(api.create('spa-da-lu',BOOKING_KEY,body,key));
    const req=http.expectOne(url);expect(req.request.headers.get('Idempotency-Key')).toBe(BOOKING_KEY);
    const booking=bookingFor(body);req.flush(booking,{status:200,statusText:'OK',headers:{'Idempotency-Replayed':'true'}});
    expect(await result).toEqual({booking,replayed:true});
  });
  it('rejects a logged out customer without issuing a request',async()=>{
    user=null;await expect(firstValueFrom(api.create('spa-da-lu',BOOKING_KEY,requestFor(),key))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('does not accept an administrative context or tenant membership',async()=>{
    user={...user!,context:'TENANT',tenantId:TENANT};
    await expect(firstValueFrom(api.create('spa-da-lu',BOOKING_KEY,requestFor(),key))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('rejects an old session generation before sending the mutation',async()=>{
    generation++;await expect(firstValueFrom(api.create('spa-da-lu',BOOKING_KEY,requestFor(),key))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('discards a response arriving after a session change',async()=>{
    const body=requestFor();const result=firstValueFrom(api.create('spa-da-lu',BOOKING_KEY,body,key));
    const req=http.expectOne(url);generation++;
    req.flush(bookingFor(body),{status:201,statusText:'Created',headers:{'Idempotency-Replayed':'false'}});
    await expect(result).rejects.toThrow();
  });
  it('rejects a malformed slug and key before the network',async()=>{
    await expect(firstValueFrom(api.create('../admin',BOOKING_KEY,requestFor(),key))).rejects.toThrow();
    await expect(firstValueFrom(api.create('spa-da-lu','bad',requestFor(),key))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('rejects a malformed success response, not fabricating a booking',async()=>{
    const result=firstValueFrom(api.create('spa-da-lu',BOOKING_KEY,requestFor(),key));
    http.expectOne(url).flush({},{status:201,statusText:'Created',headers:{'Idempotency-Replayed':'false'}});
    await expect(result).rejects.toThrow();
  });
  it('preserves relationship-required conflict for the UI without a retry',async()=>{
    const result=firstValueFrom(api.create('spa-da-lu',BOOKING_KEY,requestFor(),key));
    http.expectOne(url).flush({code:'CUSTOMER_RELATIONSHIP_REQUIRED'},{status:409,statusText:'Conflict'});
    await expect(result).rejects.toMatchObject({status:409,error:{code:'CUSTOMER_RELATIONSHIP_REQUIRED'}});
    http.expectNone(url);
  });
});
