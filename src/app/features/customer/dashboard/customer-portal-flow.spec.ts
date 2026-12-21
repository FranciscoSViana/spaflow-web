import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomerPortalBooking, CustomerPortalPage, CustomerPortalSession } from '../models/customer-portal.model';
import { CustomerPortalService } from '../services/customer-portal.service';
import { APPROVED, BOOKING, BOOKING_ID, CANCELLED, CONFIRMATION, CONFIRMED, OTHER_TENANT, OTHER_USER,
  PAYMENT, PAYMENT_ID, PENDING, PROFILE, REQUEST, REQUEST_ID, SESSION, SPA, TENANT, page } from '../tests/customer-portal.fixture';
import { CustomerPortalFlow } from './customer-portal-flow';

describe('CustomerPortalFlow',()=>{
  let flow:CustomerPortalFlow;
  const session=signal<CustomerPortalSession|null>(SESSION);
  const api={session:()=>session(),profile:vi.fn(),spas:vi.fn(),bookings:vi.fn(),booking:vi.fn(),
    payments:vi.fn(),payment:vi.fn(),createLink:vi.fn(),linkDetails:vi.fn(),cancelLink:vi.fn(),confirmLink:vi.fn()};
  beforeEach(()=>{
    vi.resetAllMocks();session.set(SESSION);
    api.profile.mockReturnValue(of(PROFILE));api.spas.mockReturnValue(of(page(SPA)));
    api.bookings.mockReturnValue(of(page(BOOKING)));api.booking.mockReturnValue(of(BOOKING));
    api.payments.mockReturnValue(of(page(PAYMENT)));api.payment.mockReturnValue(of(PAYMENT));
    api.createLink.mockReturnValue(of(REQUEST));api.linkDetails.mockReturnValue(of(PENDING));
    api.cancelLink.mockReturnValue(of(undefined));api.confirmLink.mockReturnValue(of(CONFIRMATION));
    flow=new CustomerPortalFlow(api as unknown as CustomerPortalService);flow.syncSession(SESSION.key);
  });
  afterEach(()=>flow.destroy());
  function knownLink(details=PENDING):void {
    flow.open('links');flow.setReference(REQUEST_ID);api.linkDetails.mockReturnValue(of(details));flow.findLink();
  }
  it('automatically loads only own profile on initialization',()=>{
    expect(flow.view().profile).toEqual(PROFILE);expect(api.profile).toHaveBeenCalledTimes(1);
    expect(api.spas).not.toHaveBeenCalled();expect(api.bookings).not.toHaveBeenCalled();expect(api.payments).not.toHaveBeenCalled();
  });
  it('does not reload while same session remains',()=>{
    flow.syncSession(SESSION.key);expect(api.profile).toHaveBeenCalledTimes(1);
  });
  it('hides private state immediately after logout and clears on sync',()=>{
    flow.open('bookings');flow.openBooking(BOOKING_ID);session.set(null);
    expect(flow.view().booking).toBeNull();expect(flow.view().profile).toBeNull();
    flow.syncSession(null);flow.open('payments');expect(api.payments).not.toHaveBeenCalled();
  });
  it('rejects stale responses after user switches',()=>{
    const late=new Subject<CustomerPortalPage<CustomerPortalBooking>>();api.bookings.mockReturnValue(late);
    flow.open('bookings');session.set({userId:OTHER_USER,generation:2,key:OTHER_USER+':2'});
    api.profile.mockReturnValue(of({...PROFILE,userId:OTHER_USER,fullName:'Outra conta'}));
    flow.syncSession(OTHER_USER+':2');late.next(page(BOOKING));
    expect(flow.view().profile?.userId).toBe(OTHER_USER);expect(flow.view().bookings).toBeNull();
  });
  it('paged bookings select only linked spa known from API',()=>{
    flow.open('spas');flow.selectSpa(OTHER_TENANT,'bookings');expect(api.bookings).not.toHaveBeenCalled();
    flow.selectSpa(TENANT,'bookings');expect(api.bookings).toHaveBeenCalledWith(0,20,TENANT);
    flow.readBookings(1);expect(api.bookings).toHaveBeenCalledWith(1,20,TENANT);
    flow.clearFilter();expect(api.bookings).toHaveBeenLastCalledWith(0,20,undefined);
  });
  it('loads exact booking detail from a trusted page',()=>{
    flow.open('bookings');flow.openBooking(REQUEST_ID);expect(api.booking).not.toHaveBeenCalled();
    flow.openBooking(BOOKING_ID);expect(api.booking).toHaveBeenCalledWith(BOOKING_ID,TENANT);
    expect(flow.view().booking).toEqual(BOOKING);flow.closeDetail();expect(flow.view().booking).toBeNull();
  });
  it('filters payments and requests exact detail',()=>{
    flow.open('spas');flow.selectSpa(TENANT,'payments');expect(api.payments).toHaveBeenCalledWith(0,20,TENANT);
    flow.openPayment(PAYMENT_ID);expect(api.payment).toHaveBeenCalledWith(PAYMENT_ID,TENANT);
    expect(flow.view().payment).toEqual(PAYMENT);
  });
  it('clears earlier page data if a subsequent query fails',()=>{
    flow.open('bookings');api.bookings.mockReturnValue(throwError(()=>new HttpErrorResponse({status:500,error:'internal'})));
    flow.readBookings(1);expect(flow.view().bookings).toBeNull();expect(flow.view().error).not.toContain('internal');
  });
  it('clears all portal data on rejected access',()=>{
    flow.open('spas');api.bookings.mockReturnValue(throwError(()=>new HttpErrorResponse({status:403})));
    flow.open('bookings');expect(flow.view().profile).toBeNull();expect(flow.view().spas).toBeNull();expect(flow.view().filter).toBeNull();
  });
  it('does not create link requests from invalid slug',()=>{
    flow.open('links');flow.createLink('../admin');expect(api.createLink).not.toHaveBeenCalled();
  });
  it('creates a relationship and uses exact reference returned',()=>{
    flow.open('links');flow.createLink(' Spa-da-Lu ');expect(api.createLink).toHaveBeenCalledWith('spa-da-lu');
    expect(api.linkDetails).toHaveBeenCalledWith(REQUEST_ID,TENANT);expect(flow.view().reference).toBe(REQUEST_ID);
    expect(flow.view().requestedSlug).toBe('spa-da-lu');expect(flow.view().link).toEqual(PENDING);
    flow.createLink('spa-da-lu');expect(api.createLink).toHaveBeenCalledTimes(1);
  });
  it('requires acceptance and a server-approved request before confirming',()=>{
    knownLink();flow.setAccepted(true);flow.confirmLink();expect(api.confirmLink).not.toHaveBeenCalled();
    knownLink(APPROVED);flow.confirmLink();expect(api.confirmLink).not.toHaveBeenCalled();
    flow.setAccepted(true);api.linkDetails.mockReturnValue(of(CONFIRMED));flow.confirmLink();
    expect(api.confirmLink).toHaveBeenCalledWith(REQUEST_ID,TENANT);expect(flow.view().link).toEqual(CONFIRMED);
  });
  it('cancels only a pending request after acceptance',()=>{
    knownLink(APPROVED);flow.setAccepted(true);flow.cancelLink();expect(api.cancelLink).not.toHaveBeenCalled();
    knownLink(PENDING);flow.cancelLink();expect(api.cancelLink).not.toHaveBeenCalled();
    flow.setAccepted(true);api.linkDetails.mockReturnValue(of(CANCELLED));flow.cancelLink();expect(api.cancelLink).toHaveBeenCalledWith(REQUEST_ID);
    expect(flow.view().link?.status).toBe('CANCELLED');
  });
  it('changing reference clears old authorization and acceptance',()=>{
    knownLink(APPROVED);flow.setAccepted(true);flow.setReference(BOOKING_ID);flow.confirmLink();
    expect(api.confirmLink).not.toHaveBeenCalled();expect(flow.view().link).toBeNull();expect(flow.view().accepted).toBe(false);
  });
  it('prevents duplicate submission during link mutation and clears eligibility on uncertain outcome',()=>{
    knownLink(APPROVED);flow.setAccepted(true);const late=new Subject<typeof CONFIRMATION>();api.confirmLink.mockReturnValue(late);
    flow.confirmLink();flow.confirmLink();expect(api.confirmLink).toHaveBeenCalledTimes(1);
    late.error(new HttpErrorResponse({status:0}));expect(flow.view().link).toBeNull();expect(flow.view().reference).toBe(REQUEST_ID);
    flow.confirmLink();expect(api.confirmLink).toHaveBeenCalledTimes(1);
  });
  it('blocks other operations while profile query is pending',()=>{
    const late=new Subject<typeof PROFILE>();api.profile.mockReturnValue(late);flow.refreshProfile();
    flow.open('links');flow.createLink('spa-da-lu');expect(api.createLink).not.toHaveBeenCalled();
    late.next(PROFILE);expect(flow.view().profile).toEqual(PROFILE);
  });
});
