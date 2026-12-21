import type { PublicBookingStatus } from '../models/public-booking.model';
import type { PublicBookingAccessChallenge, PublicBookingAccessCredential, PublicBookingAccessRequest, PublicBookingActions, PublicBookingCancellationRequest, PublicBookingCancellationResponse, PublicBookingDateRange, PublicBookingRescheduleAvailability, PublicBookingRescheduleRequest, PublicBookingRescheduleResponse, PublicManagedBooking } from '../models/public-booking-management.model';
import { validateBookingInstant } from './public-booking.validator';
import { tenantDate, validatePublicDate, validatePublicId, validatePublicSlots } from './public-catalog.validator';

function invalid(): never { throw new Error('Dados de gerenciamento de agendamento inválidos.'); }
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return invalid();
  return value;
}
function boolean(value: unknown): boolean {
  if (typeof value !== 'boolean') return invalid();
  return value;
}
function revision(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return invalid();
  return value;
}
function timezone(value: unknown): string {
  const zone = text(value);
  try { new Intl.DateTimeFormat('pt-BR', { timeZone: zone }).format(); }
  catch { return invalid(); }
  return zone;
}
function expectedId(value: unknown, bookingId: string): string {
  const id = validatePublicId(value);
  if (id.toLowerCase() !== validatePublicId(bookingId).toLowerCase()) return invalid();
  return id;
}
function status(value: unknown): PublicBookingStatus {
  const valid: readonly PublicBookingStatus[] = ['PENDING_CONFIRMATION','CONFIRMED','CANCELLED','COMPLETED','NO_SHOW','EXPIRED'];
  return valid.find(item => item === value) ?? invalid();
}
function actions(value: unknown, currentStatus: PublicBookingStatus): PublicBookingActions {
  const row = object(value);
  const result = { canCancel: boolean(row['canCancel']), canReschedule: boolean(row['canReschedule']) };
  if (currentStatus !== 'PENDING_CONFIRMATION' && currentStatus !== 'CONFIRMED' && (result.canCancel || result.canReschedule)) return invalid();
  return result;
}
function interval(start: unknown, end: unknown): { start: string; end: string } {
  const a = validateBookingInstant(start);
  const b = validateBookingInstant(end);
  if (Date.parse(a) >= Date.parse(b)) return invalid();
  return { start: a, end: b };
}
function futureExpiry(value: unknown): string {
  const expiresAt = validateBookingInstant(value);
  if (Date.parse(expiresAt) <= Date.now()) return invalid();
  return expiresAt;
}

export function validateAccessContact(value: string): PublicBookingAccessRequest {
  const raw = text(value);
  if (raw.length > 254) return invalid();
  const contact = raw.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) return { contact: contact.toLowerCase() };
  if (/^\+[1-9][0-9]{7,14}$/.test(contact)) return { contact };
  return invalid();
}
export function validateAccessToken(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value)) return invalid();
  return value;
}
export function validateAccessChallenge(value: unknown): PublicBookingAccessChallenge {
  const row = object(value);
  return { verificationId: validatePublicId(row['verificationId']), expiresAt: futureExpiry(row['expiresAt']) };
}
export function validateAccessCredential(value: unknown): PublicBookingAccessCredential {
  const row = object(value);
  if (row['verified'] !== true) return invalid();
  return { verified: true, accessToken: validateAccessToken(row['accessToken']), expiresAt: futureExpiry(row['expiresAt']) };
}
export function validateManagedBooking(value: unknown, bookingId: string): PublicManagedBooking {
  const row = object(value);
  const state = status(row['status']);
  const price = row['price'];
  const expiry = row['expiresAt'] == null ? null : validateBookingInstant(row['expiresAt']);
  if (row['currency'] !== 'BRL' || typeof price !== 'number' || !Number.isFinite(price) || price < 0
    || (state === 'PENDING_CONFIRMATION' && expiry === null)) return invalid();
  return {
    bookingId: expectedId(row['bookingId'], bookingId), serviceId: validatePublicId(row['serviceId']),
    professionalId: validatePublicId(row['professionalId']), serviceName: text(row['serviceName']),
    professionalName: text(row['professionalName']), ...interval(row['start'], row['end']),
    timezone: timezone(row['timezone']), status: state, scheduleRevision: revision(row['scheduleRevision']),
    price, currency: 'BRL', expiresAt: expiry, actions: actions(row['actions'], state)
  };
}
export function validateCancellationRequest(value: string | null): PublicBookingCancellationRequest {
  if (value !== null && (typeof value !== 'string' || value.length > 500)) return invalid();
  return { reason: value?.trim() || null };
}
export function validateCancellationResponse(value: unknown, bookingId: string): PublicBookingCancellationResponse {
  const row = object(value);
  if (row['status'] !== 'CANCELLED') return invalid();
  return { bookingId: expectedId(row['bookingId'], bookingId), status: 'CANCELLED', actions: actions(row['actions'], 'CANCELLED') };
}
export function shiftPublicDate(date: string, days: number): string {
  const instant = new Date(validatePublicDate(date) + 'T00:00:00Z');
  instant.setUTCDate(instant.getUTCDate() + days);
  return validatePublicDate(instant.toISOString().slice(0, 10));
}
export function validateBookingDateRange(from: string, to: string, zone: string, now = new Date()): PublicBookingDateRange {
  validatePublicDate(from); validatePublicDate(to);
  const today = tenantDate(now, timezone(zone));
  if (from < today || to < from || to > shiftPublicDate(from, 6) || to > shiftPublicDate(today, 90)) return invalid();
  return { from, to };
}
export function validateRescheduleAvailability(value: unknown, booking: PublicManagedBooking,
  range: PublicBookingDateRange): PublicBookingRescheduleAvailability {
  const row = object(value);
  const bookingId = expectedId(row['bookingId'], booking.bookingId);
  const current = interval(row['currentStart'], row['currentEnd']);
  const zone = timezone(row['timezone']);
  const currentRevision = revision(row['scheduleRevision']);
  const duration = row['durationMinutes'];
  if (currentRevision !== booking.scheduleRevision || Date.parse(current.start) !== Date.parse(booking.start)
    || Date.parse(current.end) !== Date.parse(booking.end) || zone !== booking.timezone || row['from'] !== range.from || row['to'] !== range.to
    || typeof duration !== 'number' || !Number.isSafeInteger(duration) || duration <= 0 || !Array.isArray(row['days'])) return invalid();
  const count = (Date.parse(range.to) - Date.parse(range.from)) / 86400000 + 1;
  if (!Number.isSafeInteger(count) || count < 1 || count > 7 || row['days'].length !== count) return invalid();
  const days = row['days'].map((item: unknown, index: number) => {
    const day = object(item);
    const date = shiftPublicDate(range.from, index);
    if (day['date'] !== date) return invalid();
    const slots = validatePublicSlots(day['slots'], date, zone);
    if (slots.some(slot => Date.parse(slot.start) === Date.parse(booking.start)
      || Date.parse(slot.end) - Date.parse(slot.start) !== duration * 60000)) return invalid();
    return { date, slots };
  });
  return { bookingId, scheduleRevision: currentRevision, currentStart: current.start, currentEnd: current.end,
    timezone: zone, durationMinutes: duration, from: range.from, to: range.to, days };
}
export function validateRescheduleRequest(request: PublicBookingRescheduleRequest): PublicBookingRescheduleRequest {
  const expectedStart = validateBookingInstant(request.expectedStart);
  const start = validateBookingInstant(request.start);
  if (Date.parse(start) === Date.parse(expectedStart)) return invalid();
  return { expectedStart, expectedScheduleRevision: revision(request.expectedScheduleRevision), start,
    reason: validateCancellationRequest(request.reason).reason };
}
export function validateRescheduleResponse(value: unknown, bookingId: string, request: PublicBookingRescheduleRequest): PublicBookingRescheduleResponse {
  const row = object(value);
  const times = interval(row['start'], row['end']);
  const state = status(row['status']);
  const newRevision = revision(row['scheduleRevision']);
  if (Date.parse(times.start) !== Date.parse(request.start) || newRevision !== request.expectedScheduleRevision + 1) return invalid();
  return { bookingId: expectedId(row['bookingId'], bookingId), ...times, status: state,
    scheduleRevision: newRevision, actions: actions(row['actions'], state), replayed: boolean(row['replayed']) };
}
