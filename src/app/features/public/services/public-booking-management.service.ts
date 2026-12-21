import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { defer, map, Observable, take, throwIfEmpty, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { PublicBookingAccessChallenge, PublicBookingAccessCredential, PublicBookingCancellationResponse, PublicBookingDateRange, PublicBookingRescheduleAvailability, PublicBookingRescheduleRequest, PublicBookingRescheduleResponse, PublicManagedBooking } from '../models/public-booking-management.model';
import { validatePublicId, validatePublicSlug } from '../validators/public-catalog.validator';
import { validateOtp } from '../validators/public-booking.validator';
import { validateAccessChallenge, validateAccessContact, validateAccessCredential, validateAccessToken, validateBookingDateRange, validateCancellationRequest, validateCancellationResponse, validateManagedBooking, validateRescheduleAvailability, validateRescheduleRequest, validateRescheduleResponse } from '../validators/public-booking-management.validator';

@Injectable({ providedIn: 'root' })
export class PublicBookingManagementService {
  private readonly http = inject(HttpClient);

  private url(slug: string, bookingId: string): string {
    return environment.apiUrl + '/public/' + validatePublicSlug(slug) + '/bookings/' + validatePublicId(bookingId);
  }
  private authorization(token: string): HttpHeaders {
    return new HttpHeaders().set('Authorization', 'Bearer ' + validateAccessToken(token));
  }
  private post<T>(url: string, body: unknown, status: number, parse: (value: unknown) => T,
    headers = new HttpHeaders()): Observable<T> {
    return this.http.post<unknown>(url, body, { headers, observe: 'response' }).pipe(
      timeout(30000), take(1), throwIfEmpty(() => new Error('Resposta vazia.')),
      map(response => {
        if (response.status !== status) throw new Error('Resposta de agendamento inválida.');
        return parse(response.body);
      })
    );
  }
  private get<T>(url: string, token: string, parse: (value: unknown) => T, params = new HttpParams()): Observable<T> {
    return this.http.get<unknown>(url, { headers: this.authorization(token), params, observe: 'response' }).pipe(
      timeout(30000), take(1), throwIfEmpty(() => new Error('Resposta vazia.')),
      map(response => {
        if (response.status !== 200) throw new Error('Resposta de agendamento inválida.');
        return parse(response.body);
      })
    );
  }
  requestAccess(slug: string, bookingId: string, contact: string): Observable<PublicBookingAccessChallenge> {
    return defer(() => this.post(this.url(slug, bookingId) + '/access-verifications',
      validateAccessContact(contact), 202, validateAccessChallenge));
  }
  verifyAccess(slug: string, bookingId: string, verificationId: string, code: string): Observable<PublicBookingAccessCredential> {
    return defer(() => this.post(this.url(slug, bookingId) + '/access-verifications/' + validatePublicId(verificationId) + '/verify',
      { code: validateOtp(code) }, 200, validateAccessCredential));
  }
  resendAccess(slug: string, bookingId: string, verificationId: string, contact: string): Observable<void> {
    return defer(() => this.post(this.url(slug, bookingId) + '/access-verifications/' + validatePublicId(verificationId) + '/resend',
      validateAccessContact(contact), 202, () => undefined));
  }
  find(slug: string, bookingId: string, token: string): Observable<PublicManagedBooking> {
    return defer(() => this.get(this.url(slug, bookingId), token, value => validateManagedBooking(value, bookingId)));
  }
  availability(slug: string, booking: PublicManagedBooking, token: string, dates: PublicBookingDateRange): Observable<PublicBookingRescheduleAvailability> {
    return defer(() => {
      const range = validateBookingDateRange(dates.from, dates.to, booking.timezone);
      const params = new HttpParams().set('from', range.from).set('to', range.to);
      return this.get(this.url(slug, booking.bookingId) + '/availability', token,
        value => validateRescheduleAvailability(value, booking, range), params);
    });
  }
  cancel(slug: string, bookingId: string, token: string, reason: string | null): Observable<PublicBookingCancellationResponse> {
    return defer(() => this.post(this.url(slug, bookingId) + '/cancel', validateCancellationRequest(reason),
      200, value => validateCancellationResponse(value, bookingId), this.authorization(token)));
  }
  reschedule(slug: string, bookingId: string, token: string, key: string,
    request: PublicBookingRescheduleRequest): Observable<PublicBookingRescheduleResponse> {
    return defer(() => {
      const body = validateRescheduleRequest(request);
      return this.post(this.url(slug, bookingId) + '/reschedule', body, 200,
        value => validateRescheduleResponse(value, bookingId, body),
        this.authorization(token).set('Idempotency-Key', validatePublicId(key)));
    });
  }
}
