import type { PublicBookingAccessChallenge, PublicBookingAccessCredential, PublicBookingRescheduleAvailability, PublicBookingRescheduleRequest, PublicBookingRescheduleResponse, PublicManagedBooking } from '../models/public-booking-management.model';
import { tenantDate } from '../validators/public-catalog.validator';
import { shiftPublicDate } from '../validators/public-booking-management.validator';

export const SLUG = 'spa-da-lu';
export const BOOKING_ID = '11111111-1111-4111-8111-111111111111';
export const OTHER_BOOKING_ID = '22222222-2222-4222-8222-222222222222';
export const SERVICE_ID = '33333333-3333-4333-8333-333333333333';
export const PROFESSIONAL_ID = '44444444-4444-4444-8444-444444444444';
export const VERIFICATION_ID = '55555555-5555-4555-8555-555555555555';
export const KEY = '66666666-6666-4666-8666-666666666666';
export const TOKEN = 'A'.repeat(43);
export const CONTACT = 'ana@example.test';
export const ZONE = 'America/Sao_Paulo';
export const TODAY = tenantDate(new Date(), ZONE);
export const ORIGINAL_DATE = shiftPublicDate(TODAY, 1);
export const NEW_DATE = shiftPublicDate(TODAY, 2);
export const BOOKING: PublicManagedBooking = {
  bookingId:BOOKING_ID, serviceId:SERVICE_ID, professionalId:PROFESSIONAL_ID, serviceName:'Massagem relaxante',
  professionalName:'Ana', start:ORIGINAL_DATE+'T13:00:00Z', end:ORIGINAL_DATE+'T14:00:00Z', timezone:ZONE,
  scheduleRevision:2, status:'CONFIRMED', price:180, currency:'BRL', expiresAt:null,
  actions:{canCancel:true,canReschedule:true}
};
export const CHALLENGE: PublicBookingAccessChallenge = {verificationId:VERIFICATION_ID,expiresAt:'2099-01-01T00:00:00Z'};
export const CREDENTIAL: PublicBookingAccessCredential = {verified:true,accessToken:TOKEN,expiresAt:'2099-01-01T00:00:00Z'};
export const SLOT = {start:NEW_DATE+'T13:00:00Z',end:NEW_DATE+'T14:00:00Z'};
export const RANGE = {from:NEW_DATE,to:NEW_DATE};
export const AVAILABILITY: PublicBookingRescheduleAvailability = {
  bookingId:BOOKING_ID,scheduleRevision:2,currentStart:BOOKING.start,currentEnd:BOOKING.end,timezone:ZONE,
  durationMinutes:60,...RANGE,days:[{date:NEW_DATE,slots:[SLOT]}]
};
export const RESCHEDULE_REQUEST: PublicBookingRescheduleRequest = {
  expectedStart:BOOKING.start,expectedScheduleRevision:2,start:SLOT.start,reason:'Novo compromisso'
};
export const RESCHEDULE_RESPONSE: PublicBookingRescheduleResponse = {
  bookingId:BOOKING_ID,...SLOT,status:'CONFIRMED',scheduleRevision:3,actions:{canCancel:true,canReschedule:false},replayed:false
};
