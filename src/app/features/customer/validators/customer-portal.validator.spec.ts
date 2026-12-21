import { describe, expect, it } from 'vitest';
import { APPROVED, BOOKING, BOOKING_ID, CONFIRMATION, OTHER_TENANT, OTHER_USER, PAYMENT, PENDING, PROFILE, REQUEST,
  REQUEST_ID, SPA, TENANT, USER, page } from '../tests/customer-portal.fixture';
import { customerId, customerLinkSlug, validateCustomerBooking, validateCustomerLinkConfirmation, validateCustomerLinkDetails,
  validateCustomerLinkRequest, validateCustomerPage, validateCustomerPagination, validateCustomerPayment,
  validateCustomerProfile, validateCustomerSpa } from './customer-portal.validator';

describe('Customer portal validators',()=>{
  it('validates customer profile for the authenticated user',()=>expect(validateCustomerProfile(PROFILE,USER)).toEqual(PROFILE));
  it('rejects a different profile or missing verification',()=>{
    expect(()=>validateCustomerProfile(PROFILE,OTHER_USER)).toThrow();
    expect(()=>validateCustomerProfile({...PROFILE,emailVerifiedAt:null},USER)).toThrow();
  });
  it('rejects impossible instants',()=>expect(()=>validateCustomerProfile({...PROFILE,createdAt:'2026-02-30T00:00:00Z'},USER)).toThrow());
  it('rejects invalid identifiers and unsafe slugs',()=>{
    expect(()=>customerId('00000000-0000-0000-0000-000000000000')).toThrow();
    expect(()=>customerLinkSlug('../admin')).toThrow();
    expect(()=>customerLinkSlug('a'.repeat(151))).toThrow();
    expect(customerLinkSlug(' Spa-da-Lu ')).toBe('spa-da-lu');
  });
  it('validates linked spa records including suspended spas',()=>{
    expect(validateCustomerSpa(SPA)).toEqual(SPA);
    expect(validateCustomerSpa({...SPA,status:'SUSPENDED'}).status).toBe('SUSPENDED');
  });
  it('validates booking detail and filter identity',()=>{
    expect(validateCustomerBooking(BOOKING,BOOKING_ID,TENANT)).toEqual(BOOKING);
    expect(()=>validateCustomerBooking(BOOKING,REQUEST_ID,TENANT)).toThrow();
    expect(()=>validateCustomerBooking(BOOKING,BOOKING_ID,OTHER_TENANT)).toThrow();
  });
  it('rejects reversed booking interval, unsupported status or invalid price',()=>{
    expect(()=>validateCustomerBooking({...BOOKING,endAt:BOOKING.startAt})).toThrow();
    expect(()=>validateCustomerBooking({...BOOKING,status:'INVALID'})).toThrow();
    expect(()=>validateCustomerBooking({...BOOKING,price:180.001})).toThrow();
  });
  it('validates payment amounts including partial refund',()=>expect(validateCustomerPayment(PAYMENT)).toEqual(PAYMENT));
  it('validates exact decimal cents with binary floating point representation',()=>{
    expect(validateCustomerPayment({...PAYMENT,amount:0.3,refundedAmount:0.2,netAmount:0.1}).netAmount).toBe(0.1);
  });
  it('rejects inconsistent payment arithmetic and inconsistent refund count',()=>{
    expect(()=>validateCustomerPayment({...PAYMENT,netAmount:170})).toThrow();
    expect(()=>validateCustomerPayment({...PAYMENT,refundCount:0})).toThrow();
    expect(()=>validateCustomerPayment({...PAYMENT,lastRefundedAt:null})).toThrow();
  });
  it('preserves backend-reported over-refund as a flagged historical record',()=>{
    const value={...PAYMENT,refundedAmount:190,netAmount:-10,status:'INCONSISTENT'};
    expect(validateCustomerPayment(value).status).toBe('INCONSISTENT');
    expect(()=>validateCustomerPayment({...value,status:'REFUNDED'})).toThrow();
  });
  it('rejects wrong payment identity, tenant and unknown method',()=>{
    expect(()=>validateCustomerPayment(PAYMENT,REQUEST_ID)).toThrow();
    expect(()=>validateCustomerPayment(PAYMENT,undefined,OTHER_TENANT)).toThrow();
    expect(()=>validateCustomerPayment({...PAYMENT,method:'UNKNOWN'})).toThrow();
  });
  it('checks pagination bounds without coercion',()=>{
    validateCustomerPagination(0,20);validateCustomerPagination(10000,100);
    expect(()=>validateCustomerPagination(-1,20)).toThrow();
    expect(()=>validateCustomerPagination(10001,20)).toThrow();
    expect(()=>validateCustomerPagination(0,101)).toThrow();
  });
  it('validates empty pages and rejects wrong metadata or duplicate records',()=>{
    const parse=(value:unknown)=>validateCustomerSpa(value);
    expect(validateCustomerPage(page(SPA),0,20,parse,row=>row.tenantId)).toEqual(page(SPA));
    expect(validateCustomerPage(page(),0,20,parse,row=>row.tenantId).items).toEqual([]);
    expect(()=>validateCustomerPage(page(SPA,SPA),0,20,parse,row=>row.tenantId)).toThrow();
    expect(()=>validateCustomerPage({...page(SPA),hasNext:true},0,20,parse,row=>row.tenantId)).toThrow();
    expect(()=>validateCustomerPage({...page(SPA),page:1},0,20,parse,row=>row.tenantId)).toThrow();
  });
  it('checks link request dates and state',()=>{
    expect(validateCustomerLinkRequest(REQUEST)).toEqual(REQUEST);
    expect(()=>validateCustomerLinkRequest({...REQUEST,expiresAt:REQUEST.createdAt})).toThrow();
    expect(()=>validateCustomerLinkRequest({...REQUEST,status:'CONFIRMED'})).toThrow();
  });
  it('accepts only server-directed confirmation eligibility',()=>{
    expect(validateCustomerLinkDetails(APPROVED,REQUEST_ID,TENANT)).toEqual(APPROVED);
    expect(validateCustomerLinkDetails(PENDING,REQUEST_ID)).toEqual(PENDING);
    expect(()=>validateCustomerLinkDetails({...PENDING,canConfirm:true},REQUEST_ID)).toThrow();
    expect(()=>validateCustomerLinkDetails({...APPROVED,linked:true},REQUEST_ID)).toThrow();
  });
  it('rejects cross-request and cross-tenant link responses',()=>{
    expect(()=>validateCustomerLinkDetails(APPROVED,BOOKING_ID)).toThrow();
    expect(()=>validateCustomerLinkDetails(APPROVED,REQUEST_ID,OTHER_TENANT)).toThrow();
    expect(()=>validateCustomerLinkConfirmation(CONFIRMATION,OTHER_TENANT)).toThrow();
    expect(validateCustomerLinkConfirmation(CONFIRMATION,TENANT)).toEqual(CONFIRMATION);
  });
});
