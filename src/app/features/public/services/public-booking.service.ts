import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { defer, map, Observable, take, throwIfEmpty, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CreatePublicBookingRequest, PublicBookingResponse, StartPublicVerificationRequest, StartPublicVerificationResponse, VerifyPublicCustomerResponse } from '../models/public-booking.model';
import { validatePublicId, validatePublicSlug } from '../validators/public-catalog.validator';
import { validateBookingResponse, validateContact, validateCreateBooking, validateOtp, validateStartVerification, validateVerifiedContact } from '../validators/public-booking.validator';

@Injectable({ providedIn: 'root' })
export class PublicBookingService {
  private readonly http = inject(HttpClient);

  private url(slug: string): string {
    return environment.apiUrl + '/public/' + validatePublicSlug(slug);
  }
  // Public endpoints use OTP, not an authenticated administrative session.
  // No automatic retries: the caller controls the exact idempotent replay.
  private post<T>(url: string, body: unknown, statuses: readonly number[], parse: (value: unknown) => T,
    headers = new HttpHeaders()): Observable<T> {
    return this.http.post<unknown>(url, body, { headers, observe: 'response' }).pipe(
      timeout(30000), take(1), throwIfEmpty(() => new Error('Resposta vazia.')),
      map(response => {
        if (!statuses.includes(response.status)) throw new Error('Resposta de agendamento inválida.');
        return parse(response.body);
      })
    );
  }
  start(slug: string, request: StartPublicVerificationRequest): Observable<StartPublicVerificationResponse> {
    return defer(() => {
      const body = validateContact(request);
      return this.post(this.url(slug) + '/customer-verifications', body, [202],
        value => validateStartVerification(value, body.channel));
    });
  }
  verify(slug: string, verificationId: string, code: string): Observable<VerifyPublicCustomerResponse> {
    return defer(() => this.post(this.url(slug) + '/customer-verifications/' + validatePublicId(verificationId) + '/verify',
      { code: validateOtp(code) }, [200], validateVerifiedContact));
  }
  resend(slug: string, verificationId: string): Observable<void> {
    return defer(() => this.post(this.url(slug) + '/customer-verifications/' + validatePublicId(verificationId) + '/resend',
      null, [202], () => undefined));
  }
  create(slug: string, key: string, request: CreatePublicBookingRequest): Observable<PublicBookingResponse> {
    return defer(() => {
      const body = validateCreateBooking(request);
      return this.post(this.url(slug) + '/bookings', body, [200, 201],
        value => validateBookingResponse(value, body), new HttpHeaders().set('Idempotency-Key', validatePublicId(key)));
    });
  }
}
