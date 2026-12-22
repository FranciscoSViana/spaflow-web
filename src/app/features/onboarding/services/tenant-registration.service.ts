import {
    Injectable,
    inject
} from '@angular/core';

import {
    HttpClient,
    HttpHeaders,
    HttpParams
} from '@angular/common/http';

import {
    Observable
} from 'rxjs';

import {
    environment
} from '../../../../environments/environment';

import {
    withAuthenticationContext
} from '../../../core/auth/context/authentication-context';

import {
    RegistrationAvailability,
    ActivateTenantOwnerRequest,
    ResendRegistrationVerificationRequest,
    TenantRegistration,
    TenantRegistrationPage,
    TenantRegistrationRequest,
    TenantRegistrationResponse,
    TenantRegistrationStatus,
    VerifyRegistrationEmailRequest
} from '../models/tenant-registration.model';

@Injectable({
    providedIn: 'root'
})
export class TenantRegistrationService {

    private readonly http = inject(HttpClient);

    private readonly publicUrl =
        `${environment.apiUrl}/onboarding/establishments`;

    private readonly managementUrl =
        `${environment.apiUrl}/platform/registrations`;

    availability(): Observable<RegistrationAvailability> {

        return this.http.get<RegistrationAvailability>(
            `${this.publicUrl}/availability`
        );
    }

    register(
        request: TenantRegistrationRequest,
        idempotencyKey: string
    ): Observable<TenantRegistrationResponse> {

        return this.http.post<TenantRegistrationResponse>(
            this.publicUrl,
            request,
            {
                headers: new HttpHeaders({
                    'Idempotency-Key': idempotencyKey
                })
            }
        );
    }

    verifyEmail(
        request: VerifyRegistrationEmailRequest
    ): Observable<void> {

        return this.http.post<void>(
            `${this.publicUrl}/verify-email`,
            request
        );
    }

    resendVerification(
        request: ResendRegistrationVerificationRequest
    ): Observable<void> {

        return this.http.post<void>(
            `${this.publicUrl}/resend-verification`,
            request
        );
    }

    activateOwner(
        request: ActivateTenantOwnerRequest
    ): Observable<void> {

        return this.http.post<void>(
            `${this.publicUrl}/activate-owner`,
            request
        );
    }

    list(
        status: TenantRegistrationStatus,
        page: number,
        size = 20
    ): Observable<TenantRegistrationPage> {

        const params = new HttpParams()
            .set('status', status)
            .set('page', page)
            .set('size', size);

        return this.http.get<TenantRegistrationPage>(
            this.managementUrl,
            {
                params,
                context: withAuthenticationContext('PLATFORM')
            }
        );
    }

    findById(
        registrationId: string
    ): Observable<TenantRegistration> {

        return this.http.get<TenantRegistration>(
            `${this.managementUrl}/${encodeURIComponent(registrationId)}`,
            {
                context: withAuthenticationContext('PLATFORM')
            }
        );
    }

    approve(
        registrationId: string
    ): Observable<unknown> {

        return this.managementAction(
            registrationId,
            'approve',
            {}
        );
    }

    reject(
        registrationId: string,
        reason: string
    ): Observable<unknown> {

        return this.managementAction(
            registrationId,
            'reject',
            { reason }
        );
    }

    resendInvitation(
        registrationId: string
    ): Observable<unknown> {

        return this.managementAction(
            registrationId,
            'resend-invitation',
            {}
        );
    }

    private managementAction(
        registrationId: string,
        action: 'approve' | 'reject' | 'resend-invitation',
        body: object
    ): Observable<unknown> {

        return this.http.post(
            `${this.managementUrl}/${encodeURIComponent(registrationId)}/${action}`,
            body,
            {
                context: withAuthenticationContext('PLATFORM')
            }
        );
    }
}
