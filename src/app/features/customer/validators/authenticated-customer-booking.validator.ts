import type { AuthenticatedCustomerBookingResult, CreateAuthenticatedCustomerBookingRequest } from '../models/authenticated-customer-booking.model';
import { validateBookingInstant, validateBookingResponse } from '../../public/validators/public-booking.validator';
import { validatePublicId } from '../../public/validators/public-catalog.validator';

function invalid(): never { throw new Error('Solicitação de agendamento inválida.'); }

export function validateAuthenticatedBookingRequest(request: CreateAuthenticatedCustomerBookingRequest): CreateAuthenticatedCustomerBookingRequest {
  let phone: string | null = null;
  let message: string | null = null;
  if (request.phone !== null) {
    if (typeof request.phone !== 'string' || request.phone.length > 30) return invalid();
    const normalized = request.phone.trim().replace(/[\s()\-.]/g, '');
    if (normalized && !/^\+?[0-9]{10,15}$/.test(normalized)) return invalid();
    // Only a truly blank field is treated as omitted.
    if (!normalized && request.phone.trim()) return invalid();
    phone = normalized || null;
  }
  if (request.customerMessage !== null) {
    if (typeof request.customerMessage !== 'string' || request.customerMessage.length > 1000) return invalid();
    message = request.customerMessage.trim() || null;
  }
  return { serviceId: validatePublicId(request.serviceId), professionalId: validatePublicId(request.professionalId),
    start: validateBookingInstant(request.start), phone, customerMessage: message };
}

export function validateAuthenticatedBookingResult(value: unknown, request: CreateAuthenticatedCustomerBookingRequest,
  status: number, replayHeader: string | null): AuthenticatedCustomerBookingResult {
  if (!((status === 201 && replayHeader === 'false') || (status === 200 && replayHeader === 'true'))) return invalid();
  return { booking: validateBookingResponse(value, request), replayed: status === 200 };
}
