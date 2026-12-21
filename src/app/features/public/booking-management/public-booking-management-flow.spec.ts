import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicBookingAccessCredential, PublicBookingRescheduleResponse, PublicManagedBooking } from '../models/public-booking-management.model';
import { PublicBookingManagementService } from '../services/public-booking-management.service';
import { AVAILABILITY, BOOKING, BOOKING_ID, CHALLENGE, CONTACT, CREDENTIAL, OTHER_BOOKING_ID, RANGE, RESCHEDULE_RESPONSE, SLUG, SLOT, TOKEN, VERIFICATION_ID } from './public-booking-management.fixture';
import { PublicBookingManagementFlow } from './public-booking-management-flow';

describe('PublicBookingManagementFlow', () => {
  let flow: PublicBookingManagementFlow;
  const api = {requestAccess:vi.fn(),verifyAccess:vi.fn(),resendAccess:vi.fn(),find:vi.fn(),availability:vi.fn(),cancel:vi.fn(),reschedule:vi.fn()};
  const cancelled: PublicManagedBooking = {...BOOKING,status:'CANCELLED',actions:{canCancel:false,canReschedule:false}};
  const updated: PublicManagedBooking = {...BOOKING,...SLOT,scheduleRevision:3};
  const conflict=() => new HttpErrorResponse({status:409,error:'internal secret'});
  const transport=() => new HttpErrorResponse({status:0});
  beforeEach(() => {
    vi.resetAllMocks();
    api.requestAccess.mockReturnValue(of(CHALLENGE));
    api.verifyAccess.mockReturnValue(of(CREDENTIAL));
    api.resendAccess.mockReturnValue(of(undefined));
    api.find.mockReturnValue(of(BOOKING));
    api.availability.mockReturnValue(of(AVAILABILITY));
    api.cancel.mockReturnValue(of({bookingId:BOOKING_ID,status:'CANCELLED',actions:cancelled.actions}));
    api.reschedule.mockReturnValue(of(RESCHEDULE_RESPONSE));
    flow=new PublicBookingManagementFlow(api as unknown as PublicBookingManagementService);
    flow.open(SLUG);
  });
  afterEach(() => flow.reset());
  const identify=():void => {flow.bookingReference.set(BOOKING_ID);flow.contact.set(CONTACT);flow.requestCode();};
  const verify=():void => {flow.code.set('001234');flow.verifyCode();};
  const authorize=():void => {identify();verify();};
  const chooseReschedule=():void => {
    flow.chooseOperation('reschedule');flow.changeRange(RANGE.from,RANGE.to);flow.searchAvailability();flow.selectSlot(SLOT.start);
  };
  it('does not read details before OTP verification', () => {
    flow.refresh();identify();
    expect(api.find).not.toHaveBeenCalled();expect(flow.step()).toBe('otp');expect(flow.details()).toBeNull();
    expect(flow.notice()).toContain('Se os dados corresponderem');
  });
  it('blocks invalid input and duplicate access requests', () => {
    flow.requestCode();expect(api.requestAccess).not.toHaveBeenCalled();
    const deferred=new Subject<typeof CHALLENGE>();api.requestAccess.mockReturnValue(deferred);
    identify();flow.requestCode();expect(api.requestAccess).toHaveBeenCalledTimes(1);
    deferred.next(CHALLENGE);deferred.complete();expect(flow.step()).toBe('otp');
  });
  it('resends using the original contact and generic notice', () => {
    identify();flow.contact.set('other@example.test');flow.resendCode();
    expect(api.resendAccess).toHaveBeenCalledWith(SLUG,BOOKING_ID,VERIFICATION_ID,CONTACT);
    expect(flow.notice()).toContain('Se os dados corresponderem');
  });
  it('consults the exact booking after OTP and clears contact/code', () => {
    authorize();expect(api.verifyAccess).toHaveBeenCalledWith(SLUG,BOOKING_ID,VERIFICATION_ID,'001234');
    expect(api.find).toHaveBeenCalledWith(SLUG,BOOKING_ID,TOKEN);expect(flow.details()).toEqual(BOOKING);
    expect(flow.contact()).toBe('');expect(flow.code()).toBe('');
  });
  it('does not consult after an invalid OTP', () => {
    identify();api.verifyAccess.mockReturnValue(throwError(conflict));verify();
    expect(api.find).not.toHaveBeenCalled();expect(flow.step()).toBe('otp');expect(flow.error()).not.toContain('internal secret');
  });
  it('clears data and rejects stale responses on tenant change', () => {
    const late=new Subject<PublicManagedBooking>();api.find.mockReturnValue(late);
    authorize();flow.open('outro-spa');late.next(BOOKING);late.complete();
    expect(flow.step()).toBe('identify');expect(flow.details()).toBeNull();expect(flow.bookingReference()).toBe('');
  });
  it('does not allow operations forbidden by the backend', () => {
    api.find.mockReturnValue(of(cancelled));authorize();
    flow.chooseOperation('cancel');flow.chooseOperation('reschedule');flow.accepted.set(true);
    flow.confirmCancellation();flow.confirmReschedule();
    expect(flow.operation()).toBeNull();expect(api.cancel).not.toHaveBeenCalled();expect(api.reschedule).not.toHaveBeenCalled();
  });
  it('never cancels without explicit acceptance', () => {
    authorize();flow.chooseOperation('cancel');flow.confirmCancellation();expect(api.cancel).not.toHaveBeenCalled();
  });
  it('cancels once and reloads current details after success', () => {
    authorize();flow.chooseOperation('cancel');flow.reason.set(' Motivo ');flow.accepted.set(true);
    api.find.mockReturnValue(of(cancelled));flow.confirmCancellation();flow.confirmCancellation();
    expect(api.cancel).toHaveBeenCalledTimes(1);expect(api.cancel).toHaveBeenCalledWith(SLUG,BOOKING_ID,TOKEN,'Motivo');
    expect(flow.details()?.status).toBe('CANCELLED');expect(flow.pending()).toBe(false);
  });
  it('retries cancellation with same reason after uncertain outcome', () => {
    authorize();flow.chooseOperation('cancel');flow.reason.set('Original');flow.accepted.set(true);
    api.cancel.mockReturnValueOnce(throwError(transport));flow.confirmCancellation();
    expect(flow.pending()).toBe(true);expect(flow.details()).toBeNull();
    flow.reason.set('Alterado');api.find.mockReturnValue(of(cancelled));flow.retry();
    expect(api.cancel.mock.calls[1]).toEqual(api.cancel.mock.calls[0]);expect(flow.pending()).toBe(false);
  });
  it('requires explicit availability selection and acceptance to reschedule', () => {
    authorize();flow.chooseOperation('reschedule');flow.confirmReschedule();expect(api.reschedule).not.toHaveBeenCalled();
    flow.changeRange(RANGE.from,RANGE.to);flow.searchAvailability();flow.selectSlot('2099-01-01T00:00:00Z');
    expect(flow.selectedSlot()).toBeNull();
    flow.selectSlot(SLOT.start);flow.confirmReschedule();expect(api.reschedule).not.toHaveBeenCalled();
  });
  it('clears selected slot and acceptance on date change', () => {
    authorize();chooseReschedule();flow.accepted.set(true);
    flow.changeRange(RANGE.from,RANGE.to);expect(flow.selectedSlot()).toBeNull();expect(flow.accepted()).toBe(false);
  });
  it('reschedules and recovers canonical state rather than using the mutation result', () => {
    authorize();chooseReschedule();flow.accepted.set(true);api.find.mockReturnValue(of(updated));flow.confirmReschedule();
    expect(api.reschedule).toHaveBeenCalledTimes(1);
    const call=api.reschedule.mock.calls[0];expect(call[0]).toBe(SLUG);expect(call[1]).toBe(BOOKING_ID);expect(call[2]).toBe(TOKEN);
    expect(call[4]).toEqual({expectedStart:BOOKING.start,expectedScheduleRevision:2,start:SLOT.start,reason:null});
    expect(flow.details()).toEqual(updated);expect(flow.notice()).toContain('Reagendamento confirmado');
  });
  it('preserves key and body on ambiguous reschedule and prevents another operation', () => {
    authorize();chooseReschedule();flow.reason.set('Original');flow.accepted.set(true);
    api.reschedule.mockReturnValueOnce(throwError(transport));flow.confirmReschedule();
    expect(flow.pending()).toBe(true);flow.chooseOperation('cancel');flow.confirmCancellation();flow.refresh();
    expect(api.cancel).not.toHaveBeenCalled();expect(api.find).toHaveBeenCalledTimes(1);
    flow.reason.set('Changed');api.find.mockReturnValue(of(updated));flow.retry();
    expect(api.reschedule.mock.calls[1]).toEqual(api.reschedule.mock.calls[0]);expect(flow.pending()).toBe(false);
  });
  it('blocks duplicate submissions while the mutation is in progress', () => {
    authorize();chooseReschedule();flow.accepted.set(true);
    const pending=new Subject<PublicBookingRescheduleResponse>();api.reschedule.mockReturnValue(pending);
    flow.confirmReschedule();flow.confirmReschedule();flow.retry();
    expect(api.reschedule).toHaveBeenCalledTimes(1);expect(flow.busy()).toBe(true);
    pending.next(RESCHEDULE_RESPONSE);pending.complete();expect(flow.pending()).toBe(false);
  });
  it('requires a fresh read after a definitive conflict', () => {
    authorize();chooseReschedule();flow.accepted.set(true);api.reschedule.mockReturnValue(throwError(conflict));
    flow.confirmReschedule();expect(flow.pending()).toBe(false);expect(flow.details()).toBeNull();
    expect(flow.error()).not.toContain('internal secret');flow.confirmReschedule();expect(api.reschedule).toHaveBeenCalledTimes(1);
    flow.refresh();expect(flow.details()).toEqual(BOOKING);
  });
  it('keeps a pending operation after a conflict on retry', () => {
    authorize();chooseReschedule();flow.accepted.set(true);api.reschedule.mockReturnValueOnce(throwError(transport)).mockReturnValueOnce(throwError(conflict));
    flow.confirmReschedule();flow.retry();expect(flow.pending()).toBe(true);
    expect(api.reschedule.mock.calls[1]).toEqual(api.reschedule.mock.calls[0]);
  });
  it('reauthenticates only the original booking when replay receives 401', () => {
    authorize();chooseReschedule();flow.accepted.set(true);
    api.reschedule.mockReturnValueOnce(throwError(transport)).mockReturnValueOnce(throwError(()=>new HttpErrorResponse({status:401})));
    flow.confirmReschedule();flow.retry();expect(flow.step()).toBe('identify');expect(flow.pending()).toBe(true);
    flow.bookingReference.set(OTHER_BOOKING_ID);flow.contact.set(CONTACT);flow.requestCode();expect(api.requestAccess).toHaveBeenCalledTimes(1);
    flow.bookingReference.set(BOOKING_ID);flow.requestCode();api.verifyAccess.mockReturnValue(of({...CREDENTIAL,accessToken:'B'.repeat(43)}));verify();
    api.find.mockReturnValue(of(updated));flow.retry();
    expect(api.reschedule.mock.calls[2].slice(3)).toEqual(api.reschedule.mock.calls[0].slice(3));
    expect(api.reschedule.mock.calls[2][2]).toBe('B'.repeat(43));expect(flow.pending()).toBe(false);
  });
  it('expires locally and clears private details', () => {
    vi.useFakeTimers();
    try {
      const result:PublicBookingAccessCredential={...CREDENTIAL,expiresAt:new Date(Date.now()+1000).toISOString()};
      api.verifyAccess.mockReturnValue(of(result));authorize();expect(flow.details()).toEqual(BOOKING);
      vi.advanceTimersByTime(1001);expect(flow.step()).toBe('identify');expect(flow.details()).toBeNull();
      expect(flow.accessExpiresAt()).toBeNull();flow.refresh();expect(api.find).toHaveBeenCalledTimes(1);
    } finally {flow.reset();vi.useRealTimers();}
  });
  it('clears details on access rejection or malformed availability', () => {
    authorize();api.availability.mockReturnValue(throwError(()=>new Error('invalid response')));
    flow.chooseOperation('reschedule');flow.changeRange(RANGE.from,RANGE.to);flow.searchAvailability();
    expect(flow.details()).toBeNull();expect(flow.availability()).toBeNull();
    api.find.mockReturnValue(throwError(()=>new HttpErrorResponse({status:403})));flow.refresh();
    expect(flow.step()).toBe('identify');expect(flow.accessExpiresAt()).toBeNull();
  });
});
