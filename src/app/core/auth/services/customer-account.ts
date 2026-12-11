import {
  inject,
  Injectable
} from '@angular/core';

import { Observable, tap } from 'rxjs';

import { environment } from '../../../../environments/environment';

import { AuthService } from './auth';

import {
  RegisterCustomerRequest,
  CustomerEmailRequest,
  CustomerTokenPasswordRequest
} from '../models/auth';

@Injectable({
  providedIn: 'root'
})
export class CustomerAccountService {

  private readonly auth = inject(AuthService);

  private readonly baseUrl =
    `${environment.apiUrl}/customer/auth`;

  register(
    request: RegisterCustomerRequest
  ): Observable<void> {

    return this.auth.postWithCsrf<void>(
      `${this.baseUrl}/register`,
      request
    );
  }

  verifyEmail(
    request: CustomerTokenPasswordRequest
  ): Observable<void> {

    return this.auth.postWithCsrf<void>(
      `${this.baseUrl}/verify-email`,
      request
    );
  }

  resendVerification(
    request: CustomerEmailRequest
  ): Observable<void> {

    return this.auth.postWithCsrf<void>(
      `${this.baseUrl}/resend-verification`,
      request
    );
  }

  forgotPassword(
    request: CustomerEmailRequest
  ): Observable<void> {

    return this.auth.postWithCsrf<void>(
      `${this.baseUrl}/forgot-password`,
      request
    );
  }

  resetPassword(
    request: CustomerTokenPasswordRequest
  ): Observable<void> {

    return this.auth.postWithCsrf<void>(
      `${this.baseUrl}/reset-password`,
      request
    ).pipe(
      tap(() => {
        this.auth.clearSession('CUSTOMER');
      })
    );
  }
}
