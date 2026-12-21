import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicSlot } from '../../public/models/public-catalog.model';
import type { PublicCatalogService } from '../../public/services/public-catalog.service';
import { tenantDate } from '../../public/validators/public-catalog.validator';
import type { AuthenticatedCustomerBookingResult } from '../models/authenticated-customer-booking.model';
import type { AuthenticatedCustomerBookingService } from '../services/authenticated-customer-booking.service';
import type { CustomerPortalService } from '../services/customer-portal.service';
import { SESSION, OTHER_USER } from '../tests/customer-portal.fixture';
import { BOOKING_KEY, futureSlot, PROFESSIONAL, receiptFor, requestFor, SERVICE, TENANT } from '../tests/authenticated-customer-booking.fixture';
import { CustomerBookingFlow } from './customer-booking-flow';
import type { CustomerPortalSession } from '../models/customer-portal.model';

describe('CustomerBookingFlow',()=>{
  let flow:CustomerBookingFlow,slot:PublicSlot;
  const session=signal<CustomerPortalSession|null>(SESSION);
  const catalog={tenant:vi.fn(),services:vi.fn(),professionals:vi.fn(),slots:vi.fn()};
  const api={create:vi.fn()};
  const portal={session:()=>session()};
  const newKey=vi.fn(()=>BOOKING_KEY);
  beforeEach(()=>{
    vi.resetAllMocks();session.set(SESSION);slot=futureSlot();newKey.mockReturnValue(BOOKING_KEY);
    catalog.tenant.mockReturnValue(of(TENANT));catalog.services.mockReturnValue(of([SERVICE]));
    catalog.professionals.mockReturnValue(of([PROFESSIONAL]));catalog.slots.mockReturnValue(of([slot]));
    api.create.mockReturnValue(of(receiptFor(requestFor(slot))));
    flow=new CustomerBookingFlow(catalog as unknown as PublicCatalogService,api as unknown as AuthenticatedCustomerBookingService,
      portal as unknown as CustomerPortalService,newKey);
    flow.syncSession(SESSION.key);
  });
  function select():void {
    flow.load(TENANT.slug);flow.selectService(SERVICE.id);flow.selectProfessional(PROFESSIONAL.id);
    flow.selectDate(tenantDate(new Date(slot.start),TENANT.timezone));flow.search();flow.selectSlot(slot.start);
  }
  function confirm():void {select();flow.setPhone('+5511999999999');flow.setMessage('Preferência de horário');flow.setAccepted(true);flow.confirm();}
  it('loads a public catalog without requiring a preexisting relationship',()=>{
    flow.load(' Spa-da-Lu ');expect(catalog.tenant).toHaveBeenCalledWith(TENANT.slug);expect(flow.view().services).toEqual([SERVICE]);
  });
  it('rejects invalid establishment slug before calling public APIs',()=>{
    flow.load('../admin');expect(catalog.tenant).not.toHaveBeenCalled();expect(flow.view().error).not.toBe('');
  });
  it('accepts only catalog service and professional choices',()=>{
    flow.load(TENANT.slug);flow.selectService('unknown');flow.selectProfessional(PROFESSIONAL.id);flow.search();
    expect(catalog.professionals).not.toHaveBeenCalled();expect(catalog.slots).not.toHaveBeenCalled();
  });
  it('queries availability with the exact tenant local date and identifiers',()=>{
    select();expect(catalog.slots).toHaveBeenCalledWith(TENANT.slug,SERVICE.id,PROFESSIONAL.id,
      tenantDate(new Date(slot.start),TENANT.timezone),TENANT.timezone);expect(flow.view().selection?.price).toBe(PROFESSIONAL.price);
  });
  it('refuses invalid date and discards slots when the date changes',()=>{
    flow.load(TENANT.slug);flow.selectService(SERVICE.id);flow.selectProfessional(PROFESSIONAL.id);
    flow.selectDate('2026-02-30');flow.search();expect(catalog.slots).not.toHaveBeenCalled();expect(flow.view().slots).toEqual([]);
  });
  it('does not select arbitrary or expired slots',()=>{
    const past={start:'2000-01-01T09:00:00Z',end:'2000-01-01T10:00:00Z'};
    catalog.slots.mockReturnValue(of([past,slot]));flow.load(TENANT.slug);flow.selectService(SERVICE.id);
    flow.selectProfessional(PROFESSIONAL.id);flow.search();flow.selectSlot(past.start);expect(flow.view().selection).toBeNull();
    flow.selectSlot('2099-01-01T09:00:00Z');expect(flow.view().selection).toBeNull();
  });
  it('requires affirmative confirmation and resets it if fields change',()=>{
    select();flow.confirm();flow.setAccepted(true);flow.setMessage('Novo detalhe');flow.confirm();
    expect(api.create).not.toHaveBeenCalled();expect(flow.view().accepted).toBe(false);
  });
  it('sends exact authenticated booking and stores validated receipt',()=>{
    confirm();expect(api.create).toHaveBeenCalledWith(TENANT.slug,BOOKING_KEY,requestFor(slot),SESSION.key);
    expect(flow.view().phase).toBe('receipt');expect(flow.hasPendingBooking()).toBe(false);
    expect(flow.view().phone).toBe('');expect(flow.view().message).toBe('');
  });
  it('does not submit a second mutation on double click',()=>{
    const pending=new Subject<AuthenticatedCustomerBookingResult>();api.create.mockReturnValue(pending);
    confirm();flow.confirm();expect(api.create).toHaveBeenCalledTimes(1);expect(flow.hasPendingBooking()).toBe(true);
    pending.next(receiptFor(requestFor(slot)));expect(flow.view().phase).toBe('receipt');
  });
  it('keeps the exact frozen request and key after ambiguous network failure',()=>{
    api.create.mockReturnValueOnce(throwError(()=>new HttpErrorResponse({status:0}))).mockReturnValueOnce(of(receiptFor(requestFor(slot),true)));
    confirm();expect(flow.view().phase).toBe('uncertain');const first=api.create.mock.calls[0];
    flow.setPhone('11988888888');flow.returnToCatalog();flow.load('other-spa');flow.retry();
    const second=api.create.mock.calls[1];expect(second).toEqual(first);expect(second[2]).toBe(first[2]);
    expect(Object.isFrozen(second[2])).toBe(true);expect(newKey).toHaveBeenCalledTimes(1);expect(flow.view().receipt?.replayed).toBe(true);
  });
  it('does not unlock a new booking if replay is rejected after an uncertain first response',()=>{
    api.create.mockReturnValueOnce(throwError(()=>new HttpErrorResponse({status:500})))
      .mockReturnValueOnce(throwError(()=>new HttpErrorResponse({status:409})));
    confirm();flow.retry();flow.returnToCatalog();expect(flow.hasPendingBooking()).toBe(true);
    expect(flow.view().phase).toBe('uncertain');
  });
  it('treats an invalid successful response as uncertain',()=>{
    api.create.mockReturnValue(throwError(()=>new Error('Invalid contract')));confirm();
    expect(flow.view().phase).toBe('uncertain');expect(flow.hasPendingBooking()).toBe(true);
  });
  it('recognizes relationship-required without creating or linking another customer automatically',()=>{
    api.create.mockReturnValue(throwError(()=>new HttpErrorResponse({status:409,error:{code:'CUSTOMER_RELATIONSHIP_REQUIRED'}})));
    confirm();expect(flow.view().phase).toBe('relationship');expect(flow.hasPendingBooking()).toBe(false);
    expect(flow.view().error).toContain('vinculação segura');
  });
  it('requires a fresh availability search after a definitive rejection',()=>{
    api.create.mockReturnValue(throwError(()=>new HttpErrorResponse({status:409})));confirm();
    expect(flow.view().phase).toBe('rejected');flow.returnToCatalog();expect(flow.view().phase).toBe('catalog');
    expect(flow.view().slots).toEqual([]);expect(flow.view().selection).toBeNull();expect(flow.view().accepted).toBe(false);
  });
  it('does not expose stale private state to a changed account before synchronization',()=>{
    select();flow.setMessage('Private message');
    session.set({userId:OTHER_USER,key:OTHER_USER+':2',generation:2});
    expect(flow.view().selection).toBeNull();expect(flow.view().message).toBe('');
    flow.confirm();expect(api.create).not.toHaveBeenCalled();
  });
  it('cancels in-flight request and prevents replay across account generations',()=>{
    const pending=new Subject<AuthenticatedCustomerBookingResult>();api.create.mockReturnValue(pending);
    confirm();session.set({...SESSION,key:SESSION.userId+':2',generation:2});flow.syncSession(session()!.key);
    pending.next(receiptFor(requestFor(slot)));flow.retry();
    expect(flow.view().receipt).toBeNull();expect(flow.hasPendingBooking()).toBe(false);expect(api.create).toHaveBeenCalledTimes(1);
  });
  it('clears all private state when destroyed',()=>{
    select();flow.setPhone('11999999999');flow.destroy();expect(flow.view().selection).toBeNull();expect(flow.view().phone).toBe('');
  });
});
