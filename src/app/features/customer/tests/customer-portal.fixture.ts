import type { CustomerLinkConfirmation, CustomerLinkDetails, CustomerLinkRequest, CustomerPortalBooking, CustomerPortalPage,
  CustomerPortalPayment, CustomerPortalProfile, CustomerPortalSession, CustomerPortalSpa } from '../models/customer-portal.model';

export const USER='11111111-1111-4111-8111-111111111111';
export const OTHER_USER='22222222-2222-4222-8222-222222222222';
export const TENANT='33333333-3333-4333-8333-333333333333';
export const OTHER_TENANT='44444444-4444-4444-8444-444444444444';
export const BOOKING_ID='55555555-5555-4555-8555-555555555555';
export const PAYMENT_ID='66666666-6666-4666-8666-666666666666';
export const REQUEST_ID='77777777-7777-4777-8777-777777777777';
export const LINK_ID='88888888-8888-4888-8888-888888888888';
export const AT='2026-12-19T10:00:00Z';
export const LATER='2026-12-19T11:00:00Z';
export const SESSION:CustomerPortalSession={userId:USER,generation:1,key:USER+':1'};
export const PROFILE:CustomerPortalProfile={userId:USER,fullName:'Cliente Homologação',email:'cliente@example.test',emailVerifiedAt:AT,createdAt:AT};
export const SPA:CustomerPortalSpa={tenantId:TENANT,name:'Spa da Lu',slug:'spa-da-lu',status:'ACTIVE',linkedAt:AT};
export const BOOKING:CustomerPortalBooking={id:BOOKING_ID,tenantId:TENANT,spaName:SPA.name,spaSlug:SPA.slug,
  serviceName:'Massagem relaxante',startAt:AT,endAt:LATER,status:'CONFIRMED',durationMinutes:60,price:180};
export const PAYMENT:CustomerPortalPayment={id:PAYMENT_ID,tenantId:TENANT,bookingId:BOOKING_ID,spaName:SPA.name,spaSlug:SPA.slug,
  serviceName:BOOKING.serviceName,amount:180,refundedAmount:20,netAmount:160,currency:'BRL',method:'PIX',
  source:'MANUAL',status:'PARTIALLY_REFUNDED',refundCount:1,receivedAt:AT,lastRefundedAt:LATER};
export const REQUEST:CustomerLinkRequest={requestId:REQUEST_ID,tenantId:TENANT,status:'PENDING',createdAt:AT,
  expiresAt:'2026-12-20T10:00:00Z',reviewedAt:null};
export const PENDING:CustomerLinkDetails={...REQUEST,confirmedAt:null,authorizationExpiresAt:null,linked:false,canConfirm:false};
export const APPROVED:CustomerLinkDetails={...PENDING,status:'APPROVED',reviewedAt:LATER,authorizationExpiresAt:'2099-01-01T00:00:00Z',canConfirm:true};
export const CONFIRMED:CustomerLinkDetails={...APPROVED,status:'CONFIRMED',linked:true,confirmedAt:LATER,canConfirm:false};
export const CANCELLED:CustomerLinkDetails={...PENDING,status:'CANCELLED'};
export const CONFIRMATION:CustomerLinkConfirmation={linkId:LINK_ID,tenantId:TENANT,linkedAt:LATER};
export function page<T>(...items:T[]):CustomerPortalPage<T>{return {items,page:0,size:20,hasNext:false};}
