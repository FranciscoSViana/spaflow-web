import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicBookingResponse, PublicBookingSelection, StartPublicVerificationResponse } from '../models/public-booking.model';
import { PublicBookingService } from '../services/public-booking.service';
import { PublicBookingFlow } from './public-booking-flow';

describe('PublicBookingFlow', () => {
  const id='11111111-1111-4111-8111-111111111111';
  const professional='22222222-2222-4222-8222-222222222222';
  const bookingId='33333333-3333-4333-8333-333333333333';
  const expiresAt='2099-01-01T00:00:00Z';
  const selection: PublicBookingSelection={slug:'spa-da-lu',serviceId:id,professionalId:professional,serviceName:'Massagem',
    professionalName:'Ana',start:'2099-01-02T12:00:00Z',end:'2099-01-02T13:00:00Z',price:180,timezone:'America/Sao_Paulo'};
  const verification: StartPublicVerificationResponse={verificationId:id,channel:'EMAIL',expiresAt};
  const receipt: PublicBookingResponse={bookingId,serviceId:id,professionalId:professional,serviceName:'Massagem',
    start:selection.start,end:selection.end,status:'PENDING_CONFIRMATION',price:180,expiresAt};
  const api={start:vi.fn(),verify:vi.fn(),resend:vi.fn(),create:vi.fn()};
  let flow: PublicBookingFlow;
  beforeEach(() => {
    vi.resetAllMocks();
    api.start.mockReturnValue(of(verification));
    api.verify.mockReturnValue(of({verified:true,verificationToken:'A'.repeat(43),tokenExpiresAt:expiresAt}));
    api.resend.mockReturnValue(of(undefined));
    api.create.mockReturnValue(of(receipt));
    flow=new PublicBookingFlow(api as unknown as PublicBookingService);
    flow.open(selection);
  });
  function contact(): void {
    flow.fullName.set('Ana');flow.email.set('ana@example.test');flow.phone.set('+5511999999999');
  }
  function otp(): void {contact();flow.requestCode();}
  function review(): void {otp();flow.code.set('001234');flow.verifyCode();}
  function confirm(): void {review();flow.accepted.set(true);flow.confirm();}
  it('requires a selected future slot and rejects opening a second selection', () => {
    flow.open({...selection,slug:'other'});expect(flow.selection()?.slug).toBe(selection.slug);
    flow.reset();flow.open({...selection,start:'2000-01-01T00:00:00Z'});expect(flow.selection()).toBeNull();
  });
  it('rejects invalid contact without any mutation', () => {
    flow.requestCode();expect(flow.error()).toContain('Informe nome');expect(api.start).not.toHaveBeenCalled();
  });
  it('requests OTP and clears contact fields after acknowledgement', () => {
    otp();expect(flow.step()).toBe('otp');expect(flow.email()).toBe('');
    expect(api.start).toHaveBeenCalledWith(selection.slug,{fullName:'Ana',email:'ana@example.test',phone:'+5511999999999',channel:'EMAIL'});
  });
  it('prevents duplicate OTP submission while the first is in flight', () => {
    const pending=new Subject<StartPublicVerificationResponse>();api.start.mockReturnValue(pending);
    contact();flow.requestCode();flow.requestCode();expect(api.start).toHaveBeenCalledTimes(1);
    pending.next(verification);pending.complete();expect(flow.busy()).toBe(false);
  });
  it('rejects invalid OTP and never creates a booking before verification', () => {
    otp();flow.code.set('12');flow.verifyCode();flow.confirm();expect(api.verify).not.toHaveBeenCalled();expect(api.create).not.toHaveBeenCalled();
  });
  it('resends on demand and clears the previous code', () => {
    otp();flow.code.set('123456');flow.resendCode();expect(api.resend).toHaveBeenCalledWith(selection.slug,id);
    expect(flow.code()).toBe('');expect(flow.step()).toBe('otp');
  });
  it('shows only a generic message for verification errors', () => {
    otp();api.verify.mockReturnValue(throwError(()=>new HttpErrorResponse({status:429,error:'secret detail'})));
    flow.code.set('123456');flow.verifyCode();expect(flow.error()).toContain('Limite');expect(flow.error()).not.toContain('secret detail');
    expect(flow.step()).toBe('otp');
  });
  it('requires explicit confirmation after verification', () => {
    review();flow.confirm();expect(flow.step()).toBe('review');expect(api.create).not.toHaveBeenCalled();
  });
  it('sends one booking and keeps exact identifiers and slot', () => {
    review();flow.message.set('  Observação  ');flow.accepted.set(true);flow.confirm();flow.confirm();
    expect(api.create).toHaveBeenCalledTimes(1);
    const [slug,key,body]=api.create.mock.calls[0];
    expect(slug).toBe(selection.slug);expect(key).toMatch(/^[0-9a-f-]{36}$/);
    expect(body).toEqual({verificationToken:'A'.repeat(43),serviceId:id,professionalId:professional,start:selection.start,customerMessage:'Observação'});
    expect(flow.step()).toBe('receipt');expect(flow.receipt()).toEqual(receipt);expect(flow.message()).toBe('');
  });
  it('blocks concurrent create calls', () => {
    const pending=new Subject<PublicBookingResponse>();api.create.mockReturnValue(pending);
    confirm();flow.confirm();flow.retry();expect(api.create).toHaveBeenCalledTimes(1);expect(flow.canClose()).toBe(false);
    pending.next(receipt);pending.complete();expect(flow.step()).toBe('receipt');
  });
  it('reuses the same key and frozen payload after ambiguous failure', () => {
    api.create.mockReturnValueOnce(throwError(()=>new HttpErrorResponse({status:0}))).mockReturnValueOnce(of(receipt));
    confirm();expect(flow.step()).toBe('uncertain');expect(flow.canClose()).toBe(false);
    const original=api.create.mock.calls[0];flow.message.set('changed');flow.accepted.set(true);
    flow.confirm();flow.retry();expect(api.create).toHaveBeenCalledTimes(2);
    expect(api.create.mock.calls[1]).toEqual(original);expect(Object.isFrozen(original[2])).toBe(true);expect(flow.step()).toBe('receipt');
  });
  it('keeps ambiguity after an unsuccessful replay', () => {
    api.create.mockReturnValueOnce(throwError(()=>new Error('invalid response'))).mockReturnValueOnce(throwError(()=>new HttpErrorResponse({status:400})));
    confirm();flow.retry();expect(flow.step()).toBe('uncertain');expect(flow.canClose()).toBe(false);
    expect(api.create.mock.calls[1]).toEqual(api.create.mock.calls[0]);
  });
  it('allows a return to availability after a definitive initial conflict', () => {
    api.create.mockReturnValue(throwError(()=>new HttpErrorResponse({status:409,error:'secret detail'})));
    confirm();expect(flow.step()).toBe('rejected');expect(flow.canClose()).toBe(true);
    expect(flow.error()).not.toContain('secret detail');flow.retry();expect(api.create).toHaveBeenCalledTimes(1);
  });
  it('does not submit an expired verified token', () => {
    api.verify.mockReturnValue(of({verified:true,verificationToken:'A'.repeat(43),tokenExpiresAt:'2000-01-01T00:00:00Z'}));
    confirm();expect(api.create).not.toHaveBeenCalled();expect(flow.step()).toBe('rejected');
  });
  it('clears all sensitive fields and ignores late responses on reset', () => {
    const pending=new Subject<StartPublicVerificationResponse>();api.start.mockReturnValue(pending);
    contact();flow.requestCode();flow.code.set('123456');flow.message.set('private');
    flow.reset();pending.next(verification);expect(flow.step()).toBe('contact');
    expect(flow.selection()).toBeNull();expect(flow.email()).toBe('');expect(flow.code()).toBe('');expect(flow.message()).toBe('');
  });
  it('does not label an expired replay as confirmed', () => {
    api.create.mockReturnValue(of({...receipt,status:'EXPIRED',expiresAt:null}));
    confirm();expect(flow.statusLabel(flow.receipt()!.status)).toBe('Expirado');
  });
});
