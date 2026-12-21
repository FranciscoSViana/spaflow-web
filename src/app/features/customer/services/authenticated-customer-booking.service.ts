import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { defer, map, Observable, take, throwIfEmpty, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { withAuthenticationContext } from '../../../core/auth/context/authentication-context';
import { validatePublicId, validatePublicSlug } from '../../public/validators/public-catalog.validator';
import type { AuthenticatedCustomerBookingResult, CreateAuthenticatedCustomerBookingRequest } from '../models/authenticated-customer-booking.model';
import { validateAuthenticatedBookingRequest, validateAuthenticatedBookingResult } from '../validators/authenticated-customer-booking.validator';
import { CustomerPortalService } from './customer-portal.service';

@Injectable({ providedIn: 'root' })
export class AuthenticatedCustomerBookingService {
  private readonly http = inject(HttpClient);
  private readonly portal = inject(CustomerPortalService);

  create(slug: string, key: string, request: CreateAuthenticatedCustomerBookingRequest,
    expectedSessionKey: string): Observable<AuthenticatedCustomerBookingResult> {
    return defer(() => {
      if (!expectedSessionKey || this.portal.session()?.key !== expectedSessionKey) throw new Error('Sessão do cliente indisponível.');
      const url = environment.apiUrl + '/customer/spas/' + validatePublicSlug(slug) + '/bookings';
      const body = validateAuthenticatedBookingRequest(request);
      return this.http.post<unknown>(url, body, {
        headers: new HttpHeaders().set('Idempotency-Key', validatePublicId(key)),
        context: withAuthenticationContext('CUSTOMER'), observe: 'response'
      }).pipe(timeout(30000), take(1), throwIfEmpty(() => new Error('Resposta vazia.')), map(response => {
        if (this.portal.session()?.key !== expectedSessionKey) throw new Error('Sessão do cliente alterada.');
        return validateAuthenticatedBookingResult(response.body, body, response.status, response.headers.get('Idempotency-Replayed'));
      }));
    });
  }
}
