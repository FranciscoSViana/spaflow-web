import type { PublicBookingResponse } from '../../public/models/public-booking.model';
import type { PublicSlot } from '../../public/models/public-catalog.model';
import { PROFESSIONAL, SERVICE, TENANT } from '../../public/tests/public-catalog.fixture';
import type { AuthenticatedCustomerBookingResult, CreateAuthenticatedCustomerBookingRequest } from '../models/authenticated-customer-booking.model';

export const BOOKING_KEY = '88888888-8888-4888-8888-888888888888';
export const OTHER_KEY = '99999999-9999-4999-8999-999999999999';
export const BOOKING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const futureSlot = (): PublicSlot => {
  const start = new Date(Date.now() + 3 * 86400000);
  start.setUTCSeconds(0,0);
  return {start:start.toISOString(), end:new Date(start.getTime()+60*60000).toISOString()};
};
export function requestFor(slot = futureSlot()): CreateAuthenticatedCustomerBookingRequest {
  return {serviceId:SERVICE.id, professionalId:PROFESSIONAL.id, start:slot.start, phone:'+5511999999999',customerMessage:'Preferência de horário'};
}
export function bookingFor(request: CreateAuthenticatedCustomerBookingRequest): PublicBookingResponse {
  return {bookingId:BOOKING_ID, serviceId:request.serviceId, professionalId:request.professionalId,
    serviceName:SERVICE.name, start:request.start, end:new Date(Date.parse(request.start)+3600000).toISOString(),
    status:'PENDING_CONFIRMATION', price:PROFESSIONAL.price, expiresAt:new Date(Date.now()+300000).toISOString()};
}
export function receiptFor(request: CreateAuthenticatedCustomerBookingRequest, replayed=false): AuthenticatedCustomerBookingResult {
  return {booking:bookingFor(request),replayed};
}
export { PROFESSIONAL, SERVICE, TENANT };
