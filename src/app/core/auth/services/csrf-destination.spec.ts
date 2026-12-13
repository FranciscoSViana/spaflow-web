import { TestBed } from '@angular/core/testing';

import { provideHttpClient } from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { AuthService } from './auth';

import {
    environment
} from '../../../../environments/environment';

describe('AuthService - CSRF Destination Policy', () => {

    let auth: AuthService;
    let http: HttpTestingController;

    const api = environment.apiUrl;

    beforeEach(() => {

        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        });

        auth = TestBed.inject(AuthService);

        http = TestBed.inject(
            HttpTestingController
        );
    });

    afterEach(() => {
        http.verify();
    });

    const allowed = [
        '/auth/login',
        '/auth/refresh',
        '/auth/logout',
        '/auth/select-tenant',
        '/platform/auth/login',
        '/platform/auth/refresh',
        '/platform/auth/logout',
        '/customer/auth/login',
        '/customer/auth/refresh',
        '/customer/auth/logout',
        '/customer/auth/register',
        '/customer/auth/verify-email',
        '/customer/auth/resend-verification',
        '/customer/auth/forgot-password',
        '/customer/auth/reset-password'
    ];

    it.each(allowed)(
        'deve permitir %s',
        path => {

            const next = vi.fn();
            const error = vi.fn();

            const body = {
                value: 'test-value'
            };

            auth.postWithCsrf(
                `${api}${path}`,
                body
            ).subscribe({
                next,
                error
            });

            const csrf = http.expectOne(
                `${api}/auth/csrf`
            );

            expect(csrf.request.method).toBe('GET');

            expect(
                csrf.request.withCredentials
            ).toBe(true);

            csrf.flush({
                headerName: 'X-XSRF-TOKEN',
                token: 'csrf-test-token'
            });

            const request = http.expectOne(
                `${api}${path}`
            );

            expect(request.request.method).toBe('POST');

            expect(request.request.body).toEqual(body);

            expect(
                request.request.withCredentials
            ).toBe(true);

            expect(
                request.request.headers.get(
                    'X-XSRF-TOKEN'
                )
            ).toBe('csrf-test-token');

            request.flush({});

            expect(next).toHaveBeenCalledTimes(1);

            expect(error).not.toHaveBeenCalled();
        }
    );

    const forbidden = [
        'https://external.example.test/auth/login',
        '//external.example.test/auth/login',
        'http://external.example.test/auth/login',
        `${api}/customers`,
        `${api}/platform/tenants`,
        `${api}/auth/csrf`,
        `${api}/auth/login?redirect=external`,
        `${api}/auth/login#fragment`,
        `${api}/auth/login/`,
        `${api}/auth/../auth/login`,
        `${api}/auth/%6cogin`,
        `${api}//auth/login`,
        `${api}/platform/auth/select-tenant`,
        `${api}/customer/auth/select-tenant`,
        `${api}/auth/register`,
        `${api}/auth/unknown`,
        `${api}\\auth\\login`,
        ` ${api}/auth/login`,
        ''
    ];

    it.each(forbidden)(
        'deve bloquear destino %j',
        url => {

            const next = vi.fn();
            const error = vi.fn();

            auth.postWithCsrf(
                url,
                {
                    value: 'sensitive-test-value'
                }
            ).subscribe({
                next,
                error
            });

            http.expectNone(() => true);

            expect(next).not.toHaveBeenCalled();

            expect(error).toHaveBeenCalledTimes(1);

            expect(
                error.mock.calls[0][0].message
            ).toBe('Destino CSRF não autorizado.');
        }
    );
});
