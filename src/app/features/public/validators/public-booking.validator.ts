import { CreatePublicBookingRequest, PublicBookingResponse, PublicBookingStatus, PublicVerificationChannel, StartPublicVerificationRequest, StartPublicVerificationResponse, VerifyPublicCustomerResponse } from '../models/public-booking.model';
import { validatePublicDate, validatePublicId } from './public-catalog.validator';

function invalid(): never { throw new Error('Dados de agendamento inválidos.'); }
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return invalid();
  return value;
}
export function validateBookingInstant(value: unknown): string {
  const raw = text(value);
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(raw)
    || !Number.isFinite(Date.parse(raw))) return invalid();
  validatePublicDate(raw.slice(0, 10));
  return raw;
}
export function validateVerificationChannel(value: unknown): PublicVerificationChannel {
  if (value !== 'EMAIL' && value !== 'SMS') return invalid();
  return value;
}
export function validateContact(request: StartPublicVerificationRequest): StartPublicVerificationRequest {
  const fullName = text(request.fullName).trim();
  const email = text(request.email).trim();
  const phone = text(request.phone).trim();
  if (fullName.length > 150 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || !/^\+[1-9][0-9]{7,14}$/.test(phone)) return invalid();
  return { fullName, email, phone, channel: validateVerificationChannel(request.channel) };
}
export function validateOtp(value: string): string {
  if (!/^[0-9]{6}$/.test(value)) return invalid();
  return value;
}
function token(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value)) return invalid();
  return value;
}
export function validateStartVerification(value: unknown, expected: PublicVerificationChannel): StartPublicVerificationResponse {
  const row = object(value);
  const channel = validateVerificationChannel(row['channel']);
  const expiresAt = validateBookingInstant(row['expiresAt']);
  if (channel !== expected || Date.parse(expiresAt) <= Date.now()) return invalid();
  return { verificationId: validatePublicId(row['verificationId']), channel, expiresAt };
}
export function validateVerifiedContact(value: unknown): VerifyPublicCustomerResponse {
  const row = object(value);
  const tokenExpiresAt = validateBookingInstant(row['tokenExpiresAt']);
  if (row['verified'] !== true || Date.parse(tokenExpiresAt) <= Date.now()) return invalid();
  return { verified: true, verificationToken: token(row['verificationToken']), tokenExpiresAt };
}
export function validateCreateBooking(request: CreatePublicBookingRequest): CreatePublicBookingRequest {
  const message = request.customerMessage;
  if (message !== null && (typeof message !== 'string' || message.length > 1000)) return invalid();
  return { verificationToken: token(request.verificationToken), serviceId: validatePublicId(request.serviceId),
    professionalId: validatePublicId(request.professionalId), start: validateBookingInstant(request.start),
    customerMessage: message };
}
export function validateBookingResponse(value: unknown, request: Pick<CreatePublicBookingRequest, 'serviceId' | 'professionalId' | 'start'>): PublicBookingResponse {
  const row = object(value);
  const start = validateBookingInstant(row['start']);
  const end = validateBookingInstant(row['end']);
  const statuses: readonly PublicBookingStatus[] = ['PENDING_CONFIRMATION','CONFIRMED','CANCELLED','COMPLETED','NO_SHOW','EXPIRED'];
  const status = statuses.find(item => item === row['status']);
  const price = row['price'];
  const expiresAt = row['expiresAt'] === null ? null : validateBookingInstant(row['expiresAt']);
  if (!status || (status === 'PENDING_CONFIRMATION' && expiresAt === null)
    || row['serviceId'] !== request.serviceId || row['professionalId'] !== request.professionalId
    || Date.parse(start) !== Date.parse(request.start) || Date.parse(start) >= Date.parse(end)
    || typeof price !== 'number' || !Number.isFinite(price) || price < 0) return invalid();
  return { bookingId: validatePublicId(row['bookingId']), serviceId: request.serviceId,
    professionalId: request.professionalId, serviceName: text(row['serviceName']),
    start, end, status, price, expiresAt };
}
