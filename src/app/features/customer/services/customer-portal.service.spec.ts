import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/services/auth';
import { authInterceptor } from '../../../core/auth/interceptors/auth-interceptor';
import { AUTHENTICATION_CONTEXT } from '../../../core/auth/context/authentication-context';
import type { AuthenticatedUser, AuthenticationContext } from '../../../core/auth/models/auth';
import { APPROVED, BOOKING, BOOKING_ID, CONFIRMATION, OTHER_TENANT, OTHER_USER, PAYMENT, PAYMENT_ID, PROFILE, REQUEST,
  REQUEST_ID, SPA, TENANT, USER, page } from '../tests/customer-portal.fixture';
import { CustomerPortalService } from './customer-portal.service';

describe('CustomerPortalService',()=>{
  let api:CustomerPortalService,http:HttpTestingController;
  let user:AuthenticatedUser|null,generation:number;
  const base=environment.apiUrl+'/customer';
  const auth={
    user:(context:AuthenticationContext)=>context==='CUSTOMER'?user:null,
    generation:(context:AuthenticationContext)=>context==='CUSTOMER'?generation:0,
    busy:()=>false,
    isAuthenticated:(context:AuthenticationContext)=>context==='CUSTOMER'&&!!user,
    getAccessToken:(context:AuthenticationContext)=>context==='CUSTOMER'&&user?'customer-token':'different-context-token'
  };
  beforeEach(()=>{
    user={userId:USER,tenantId:null,context:'CUSTOMER',role:'CUSTOMER',fullName:PROFILE.fullName,email:PROFILE.email};generation=1;
    TestBed.configureTestingModule({providers:[provideRouter([]),provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),{provide:AuthService,useValue:auth}]});
    api=TestBed.inject(CustomerPortalService);http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  it('uses actual authentication interceptor with CUSTOMER context, not tenant token',async()=>{
    const promise=firstValueFrom(api.profile());const req=http.expectOne(base+'/me');
    expect(req.request.context.get(AUTHENTICATION_CONTEXT)).toBe('CUSTOMER');
    expect(req.request.headers.get('Authorization')).toBe('Bearer customer-token');
    expect(req.request.method).toBe('GET');expect(req.request.params.keys()).toEqual([]);
    req.flush(PROFILE);expect(await promise).toEqual(PROFILE);
  });
  it('requires a valid active customer session before sending',async()=>{
    user=null;await expect(firstValueFrom(api.profile())).rejects.toThrow();http.expectNone(()=>true);
  });
  it('rejects mismatched customer context or tenant membership',async()=>{
    user={...user!,tenantId:TENANT};await expect(firstValueFrom(api.profile())).rejects.toThrow();
    user={...user!,tenantId:null,context:'TENANT'};await expect(firstValueFrom(api.profile())).rejects.toThrow();http.expectNone(()=>true);
  });
  it('rejects profiles belonging to another account',async()=>{
    const promise=firstValueFrom(api.profile());http.expectOne(base+'/me').flush({...PROFILE,userId:OTHER_USER});
    await expect(promise).rejects.toThrow();
  });
  it('rejects a response from an earlier session generation',async()=>{
    const promise=firstValueFrom(api.profile());const req=http.expectOne(base+'/me');generation++;
    req.flush(PROFILE);await expect(promise).rejects.toThrow();
  });
  it('loads spas using bounded page and size',async()=>{
    const promise=firstValueFrom(api.spas(0,20));const req=http.expectOne(base+'/spas?page=0&size=20');
    req.flush(page(SPA));expect(await promise).toEqual(page(SPA));
  });
  it('lists bookings with optional tenant filter',async()=>{
    const promise=firstValueFrom(api.bookings(0,20,TENANT));const req=http.expectOne(base+'/bookings?page=0&size=20&tenantId='+TENANT);
    req.flush(page(BOOKING));expect(await promise).toEqual(page(BOOKING));
  });
  it('rejects bookings outside the requested tenant filter',async()=>{
    const promise=firstValueFrom(api.bookings(0,20,TENANT));http.expectOne(base+'/bookings?page=0&size=20&tenantId='+TENANT)
      .flush(page({...BOOKING,tenantId:OTHER_TENANT}));await expect(promise).rejects.toThrow();
  });
  it('requests a booking detail without user ID in request',async()=>{
    const promise=firstValueFrom(api.booking(BOOKING_ID,TENANT));const req=http.expectOne(base+'/bookings/'+BOOKING_ID);
    req.flush(BOOKING);expect(await promise).toEqual(BOOKING);
  });
  it('lists payments and requests exact payment detail',async()=>{
    const promise=firstValueFrom(api.payments(0,20));http.expectOne(base+'/payments?page=0&size=20').flush(page(PAYMENT));
    expect(await promise).toEqual(page(PAYMENT));
    const detail=firstValueFrom(api.payment(PAYMENT_ID,TENANT));http.expectOne(base+'/payments/'+PAYMENT_ID).flush(PAYMENT);
    expect(await detail).toEqual(PAYMENT);
  });
  it('rejects invalid pagination and identifiers before network',async()=>{
    await expect(firstValueFrom(api.spas(10001,20))).rejects.toThrow();
    await expect(firstValueFrom(api.payments(0,20,'../admin'))).rejects.toThrow();
    await expect(firstValueFrom(api.booking('invalid',TENANT))).rejects.toThrow();
    await expect(firstValueFrom(api.confirmLink(REQUEST_ID,''))).rejects.toThrow();http.expectNone(()=>true);
  });
  it('requests a relationship with normalized slug and CUSTOMER bearer',async()=>{
    const promise=firstValueFrom(api.createLink(' Spa-da-Lu '));const req=http.expectOne(base+'/link-requests');
    expect(req.request.method).toBe('POST');expect(req.request.headers.get('Authorization')).toBe('Bearer customer-token');
    expect(req.request.body).toEqual({spaSlug:'spa-da-lu'});req.flush(REQUEST,{status:202,statusText:'Accepted'});
    expect(await promise).toEqual(REQUEST);
  });
  it('consults only the referenced link details',async()=>{
    const promise=firstValueFrom(api.linkDetails(REQUEST_ID,TENANT));http.expectOne(base+'/link-requests/'+REQUEST_ID).flush(APPROVED);
    expect(await promise).toEqual(APPROVED);
  });
  it('uses exact DELETE contract for pending link cancellation',async()=>{
    const promise=firstValueFrom(api.cancelLink(REQUEST_ID));const req=http.expectOne(base+'/link-requests/'+REQUEST_ID);
    expect(req.request.method).toBe('DELETE');req.flush(null,{status:204,statusText:'No Content'});expect(await promise).toBeUndefined();
  });
  it('confirms a relationship without sending customer or tenant IDs in body',async()=>{
    const promise=firstValueFrom(api.confirmLink(REQUEST_ID,TENANT));const req=http.expectOne(base+'/link-requests/'+REQUEST_ID+'/confirm');
    expect(req.request.method).toBe('POST');expect(req.request.body).toBeNull();
    req.flush(CONFIRMATION);expect(await promise).toEqual(CONFIRMATION);
  });
  it('rejects confirmation for a different tenant',async()=>{
    const promise=firstValueFrom(api.confirmLink(REQUEST_ID,TENANT));http.expectOne(base+'/link-requests/'+REQUEST_ID+'/confirm')
      .flush({...CONFIRMATION,tenantId:OTHER_TENANT});await expect(promise).rejects.toThrow();
  });
});
