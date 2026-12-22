import { TestBed } from '@angular/core/testing';

import {
    provideHttpClient
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    describe,
    beforeEach,
    afterEach,
    it,
    expect
} from 'vitest';

import {
    environment
} from '../../../../environments/environment';

import {
    AUTHENTICATION_CONTEXT
} from '../../../core/auth/context/authentication-context';

import {
    resolveApiContext,
    resolveRequestContext
} from '../../../core/auth/interceptors/auth-interceptor';

import {
    TenantRegistrationService
} from './tenant-registration.service';

import {
    TenantRegistrationRequest
} from '../models/tenant-registration.model';

describe('TenantRegistrationService', () => {

    let service: TenantRegistrationService;

    let http: HttpTestingController;

    const publicUrl =
        `${environment.apiUrl}/onboarding/establishments`;

    const managementUrl =
        `${environment.apiUrl}/platform/registrations`;

    const websiteUrl =
        `${environment.apiUrl}/website`;

    const registrationId =
        '9a98ce6d-d4d6-4450-aa52-9313f2199420';

    const idempotencyKey =
        'af7a7f25-4449-4a83-89b9-50a195626dcc';

    const registration: TenantRegistrationRequest = {

        establishmentName: 'Spa de Teste',

        requestedSlug: 'spa-de-teste',

        segment: 'SPA',

        ownerFullName: 'Proprietário Teste',

        ownerEmail: 'proprietario@example.com',

        phone: '+5511999999999',

        commercialPhone: null,

        postalCode: null,

        city: 'São Paulo',

        state: 'SP',

        addressLine: null,

        addressNumber: null,

        addressComplement: null,

        neighborhood: null,

        description: null,

        websiteUrl: null,

        instagramUrl: null,

        timezone: 'America/Sao_Paulo',

        termsVersion: 'v1',

        termsAccepted: true
    };

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(TenantRegistrationService);

        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {

        http.verify();
    });

    it('should load public registration availability', () => {

        const expected = {
            open: true,
            termsVersion: 'v1'
        };

        service.availability().subscribe(response => {
            expect(response).toEqual(expected);
        });

        const request = http.expectOne(
            `${publicUrl}/availability`
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(AUTHENTICATION_CONTEXT)
        ).toBeNull();

        request.flush(expected);
    });

    it('should register with an idempotency key', () => {

        service.register(
            registration,
            idempotencyKey
        ).subscribe();

        const request = http.expectOne(publicUrl);

        expect(request.request.method).toBe('POST');

        expect(request.request.body).toEqual(registration);

        expect(
            request.request.headers.get('Idempotency-Key')
        ).toBe(idempotencyKey);

        expect(
            request.request.context.get(AUTHENTICATION_CONTEXT)
        ).toBeNull();

        request.flush(
            { registrationId },
            {
                status: 202,
                statusText: 'Accepted'
            }
        );
    });

    it('should verify the email using a request body', () => {

        service.verifyEmail({
            token: 'test-verification-token'
        }).subscribe();

        const request = http.expectOne(
            `${publicUrl}/verify-email`
        );

        expect(request.request.method).toBe('POST');

        expect(request.request.body).toEqual({
            token: 'test-verification-token'
        });

        request.flush(null, {
            status: 204,
            statusText: 'No Content'
        });
    });

    it('should request verification resend', () => {

        service.resendVerification({
            registrationId,
            ownerEmail: registration.ownerEmail
        }).subscribe();

        const request = http.expectOne(
            `${publicUrl}/resend-verification`
        );

        expect(request.request.method).toBe('POST');

        expect(request.request.body.registrationId)
            .toBe(registrationId);

        request.flush(null, {
            status: 202,
            statusText: 'Accepted'
        });
    });

    it('should activate the owner without explicit JWT context', () => {

        service.activateOwner({

            registrationId,

            token: 'invitation-test-token',

            password: 'TestPassword123!'

        }).subscribe();

        const request = http.expectOne(
            `${publicUrl}/activate-owner`
        );

        expect(request.request.method).toBe('POST');

        expect(
            request.request.context.get(AUTHENTICATION_CONTEXT)
        ).toBeNull();

        request.flush(null, {
            status: 204,
            statusText: 'No Content'
        });
    });

    it('should list registrations using PLATFORM context', () => {

        service.list(
            'PENDING_REVIEW',
            0,
            20
        ).subscribe();

        const request = http.expectOne(
            req => req.url === managementUrl
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.params.get('status')
        ).toBe('PENDING_REVIEW');

        expect(
            request.request.context.get(AUTHENTICATION_CONTEXT)
        ).toBe('PLATFORM');

        request.flush({
            content: [],
            page: 0,
            size: 20,
            totalElements: 0
        });
    });

    it('should retrieve registration details', () => {

        service.findById(registrationId).subscribe();

        const request = http.expectOne(
            `${managementUrl}/${registrationId}`
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(AUTHENTICATION_CONTEXT)
        ).toBe('PLATFORM');

        request.flush({
            id: registrationId
        });
    });

    it('should approve using PLATFORM context', () => {

        service.approve(registrationId).subscribe();

        const request = http.expectOne(
            `${managementUrl}/${registrationId}/approve`
        );

        expect(request.request.method).toBe('POST');

        expect(
            request.request.context.get(AUTHENTICATION_CONTEXT)
        ).toBe('PLATFORM');

        request.flush({});
    });

    it('should reject with the supplied reason', () => {

        service.reject(
            registrationId,
            'Dados insuficientes'
        ).subscribe();

        const request = http.expectOne(
            `${managementUrl}/${registrationId}/reject`
        );

        expect(request.request.body).toEqual({
            reason: 'Dados insuficientes'
        });

        expect(
            request.request.context.get(AUTHENTICATION_CONTEXT)
        ).toBe('PLATFORM');

        request.flush({});
    });

    it('should request invitation resend', () => {

        service.resendInvitation(registrationId).subscribe();

        const request = http.expectOne(
            `${managementUrl}/${registrationId}/resend-invitation`
        );

        expect(request.request.method).toBe('POST');

        expect(
            request.request.context.get(AUTHENTICATION_CONTEXT)
        ).toBe('PLATFORM');

        request.flush(null, {
            status: 202,
            statusText: 'Accepted'
        });
    });

    it('should classify public onboarding as anonymous', () => {

        expect(resolveApiContext(publicUrl)).toBeNull();

        expect(
            resolveApiContext(`${publicUrl}/verify-email`)
        ).toBeNull();

        expect(
            resolveApiContext(`${publicUrl}/activate-owner`)
        ).toBeNull();
    });

    it('should classify public website as anonymous', () => {

        expect(
            resolveApiContext(`${websiteUrl}/public/platform`)
        ).toBeNull();

        expect(
            resolveApiContext(
                `${websiteUrl}/public/establishments/spa-da-lu`
            )
        ).toBeNull();
    });

    it('should resolve registrations as PLATFORM', () => {

        expect(
            resolveApiContext(managementUrl)
        ).toBe('PLATFORM');
    });

    it('should resolve the platform CMS as PLATFORM', () => {

        expect(
            resolveApiContext(`${websiteUrl}/admin/platform`)
        ).toBe('PLATFORM');
    });

    it('should resolve an establishment CMS as TENANT', () => {

        expect(
            resolveApiContext(
                `${websiteUrl}/admin/${registrationId}`
            )
        ).toBe('TENANT');
    });

    it('should reject conflicting management contexts', () => {

        expect(
            resolveRequestContext(
                managementUrl,
                'TENANT'
            )
        ).toBeNull();

        expect(
            resolveRequestContext(
                `${websiteUrl}/admin/platform`,
                'CUSTOMER'
            )
        ).toBeNull();

        expect(
            resolveRequestContext(
                `${websiteUrl}/admin/${registrationId}`,
                'PLATFORM'
            )
        ).toBeNull();
    });

    it('should not classify unknown website destinations as TENANT', () => {

        expect(
            resolveApiContext(`${websiteUrl}/unknown`)
        ).toBeNull();

        expect(
            resolveApiContext(`${websiteUrl}/admin/invalid-id`)
        ).toBeNull();
    });
});
