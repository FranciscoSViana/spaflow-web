import { TestBed } from '@angular/core/testing';

import {
    HttpClient,
    HttpHeaders,
    provideHttpClient,
    withInterceptors
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import { provideRouter } from '@angular/router';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    environment
} from '../../../../environments/environment';

import {
    AUTH_CONTEXT_ROUTES,
    AuthenticationContext,
    AuthResponse
} from '../models/auth';

import { AuthService } from '../services/auth';

import {
    withAuthenticationContext
} from '../context/authentication-context';

import {
    authInterceptor,
    resolveRequestContext
} from './auth-interceptor';

describe('AuthInterceptor - Explicit Authentication Context', () => {

    let client: HttpClient;
    let http: HttpTestingController;
    let auth: AuthService;

    const api = environment.apiUrl;

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const tenantsUrl =
        `${api}/admin/tenants`;

    const contexts: AuthenticationContext[] = [
        'PLATFORM',
        'TENANT',
        'CUSTOMER'
    ];

    const credentials = {
        email: 'usuario@example.test',
        password: 'test-only-password'
    };

    const responses: Record<
        AuthenticationContext,
        AuthResponse
    > = {

        PLATFORM: {
            accessToken: 'platform-token',
            tokenType: 'Bearer',
            userId: 'platform-user',
            tenantId: null,
            fullName: 'Administrador Global',
            email: credentials.email,
            role: 'PLATFORM_OWNER',
            context: 'PLATFORM'
        },

        TENANT: {
            accessToken: 'tenant-token',
            tokenType: 'Bearer',
            userId: 'tenant-user',
            tenantId,
            fullName: 'Administrador Spa',
            email: credentials.email,
            role: 'TENANT_OWNER',
            context: 'TENANT'
        },

        CUSTOMER: {
            accessToken: 'customer-token',
            tokenType: 'Bearer',
            userId: 'customer-user',
            tenantId: null,
            fullName: 'Cliente Spa',
            email: credentials.email,
            role: 'CUSTOMER',
            context: 'CUSTOMER'
        }
    };

    function endpoint(
        context: AuthenticationContext,
        operation: string
    ): string {

        return api
            + AUTH_CONTEXT_ROUTES[context].endpoint
            + '/'
            + operation;
    }

    function flushCsrf(): void {

        http.expectOne(
            `${api}/auth/csrf`
        ).flush({
            headerName: 'X-XSRF-TOKEN',
            token: 'csrf-test-token'
        });
    }

    function authenticate(
        context: AuthenticationContext
    ): void {

        auth.login(credentials, context).subscribe({
            error: error => {
                throw error;
            }
        });

        flushCsrf();

        http.expectOne(
            endpoint(context, 'login')
        ).flush(responses[context]);

        expect(
            auth.isAuthenticated(context)
        ).toBe(true);
    }

    beforeEach(() => {

        TestBed.configureTestingModule({
            providers: [

                provideRouter([]),

                provideHttpClient(
                    withInterceptors([
                        authInterceptor
                    ])
                ),

                provideHttpClientTesting()
            ]
        });

        client = TestBed.inject(HttpClient);

        auth = TestBed.inject(AuthService);

        http = TestBed.inject(
            HttpTestingController
        );
    });

    afterEach(() => {
        http.verify();
    });

    const platformDestinations = [
        tenantsUrl,
        `${tenantsUrl}?page=0&size=10`,
        `${tenantsUrl}/${tenantId}`,
        `${tenantsUrl}/${tenantId}/access/provision`,
        `${tenantsUrl}/${tenantId}/settings`,
        `${tenantsUrl}/${tenantId}/booking-policy`,
        `${tenantsUrl}/${tenantId}/domains`
    ];

    it.each(platformDestinations)(
        'should resolve PLATFORM for %s',
        url => {

            expect(
                resolveRequestContext(
                    url,
                    'PLATFORM'
                )
            ).toBe('PLATFORM');
        }
    );

    it.each(platformDestinations)(
        'should attach only the platform token to %s',
        url => {

            contexts.forEach(authenticate);

            client.get(url, {
                context: withAuthenticationContext(
                    'PLATFORM'
                )
            }).subscribe();

            const request = http.expectOne(url);

            expect(
                request.request.headers.get(
                    'Authorization'
                )
            ).toBe('Bearer platform-token');

            request.flush({});
        }
    );

    const incompatibleDestinations = [
        `${api}/customers`,
        `${api}/bookings`,
        `${api}/services`,
        `${api}/customer/bookings`,
        `${api}/public/spa-da-lu/services`,
        `${api}/auth/login`,
        `${api}/platform/auth/refresh`,
        `${api}/customer/auth/logout`,
        `${tenantsUrl}-invalid`,
        `${tenantsUrl}/invalid-id`,
        `${tenantsUrl}/${tenantId}/unknown`,
        `${tenantsUrl}/${tenantId}/../settings`,
        `${tenantsUrl}/%2e%2e/customers`,
        `${tenantsUrl}//${tenantId}`,
        `${tenantsUrl}\\${tenantId}`,
        'https://external.example.test/api/v1/admin/tenants',
        '//external.example.test/api/v1/admin/tenants'
    ];

    it.each(incompatibleDestinations)(
        'should reject PLATFORM context for %s',
        url => {

            authenticate('PLATFORM');

            const error = vi.fn();

            client.get(url, {
                context: withAuthenticationContext(
                    'PLATFORM'
                )
            }).subscribe({
                error
            });

            http.expectNone(() => true);

            expect(error).toHaveBeenCalledTimes(1);

            expect(
                error.mock.calls[0][0].status
            ).toBe(400);
        }
    );

    it('should preserve inferred context without explicit configuration', () => {

        authenticate('TENANT');
        authenticate('PLATFORM');

        client.get(tenantsUrl).subscribe();

        const request = http.expectOne(
            tenantsUrl
        );

        expect(
            request.request.headers.get(
                'Authorization'
            )
        ).toBe('Bearer tenant-token');

        request.flush({});
    });

    it('should reject a customer context for platform endpoints', () => {

        authenticate('CUSTOMER');

        const error = vi.fn();

        client.get(
            `${api}/platform/overview`,
            {
                context: withAuthenticationContext(
                    'CUSTOMER'
                )
            }
        ).subscribe({
            error
        });

        http.expectNone(() => true);

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('should reject a tenant context for customer endpoints', () => {

        authenticate('TENANT');

        const error = vi.fn();

        client.get(
            `${api}/customer/bookings`,
            {
                context: withAuthenticationContext(
                    'TENANT'
                )
            }
        ).subscribe({
            error
        });

        http.expectNone(() => true);

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('should not fall back to tenant or customer credentials', () => {

        authenticate('TENANT');
        authenticate('CUSTOMER');

        const error = vi.fn();

        client.get(tenantsUrl, {
            context: withAuthenticationContext(
                'PLATFORM'
            )
        }).subscribe({
            error
        });

        http.expectNone(() => true);

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            error.mock.calls[0][0].status
        ).toBe(401);

        expect(
            auth.isAuthenticated('TENANT')
        ).toBe(true);

        expect(
            auth.isAuthenticated('CUSTOMER')
        ).toBe(true);
    });

    it('should reject manual authorization with explicit context', () => {

        authenticate('PLATFORM');

        const error = vi.fn();

        client.get(tenantsUrl, {

            context: withAuthenticationContext(
                'PLATFORM'
            ),

            headers: new HttpHeaders().set(
                'Authorization',
                'Bearer conflicting-token'
            )

        }).subscribe({
            error
        });

        http.expectNone(() => true);

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            error.mock.calls[0][0].status
        ).toBe(400);
    });

    it('should refresh only the platform session after HTTP 401', () => {

        contexts.forEach(authenticate);

        const next = vi.fn();
        const error = vi.fn();

        client.get(tenantsUrl, {
            context: withAuthenticationContext(
                'PLATFORM'
            )
        }).subscribe({
            next,
            error
        });

        const original = http.expectOne(
            tenantsUrl
        );

        expect(
            original.request.headers.get(
                'Authorization'
            )
        ).toBe('Bearer platform-token');

        original.flush({}, {
            status: 401,
            statusText: 'Unauthorized'
        });

        flushCsrf();

        http.expectNone(
            endpoint('TENANT', 'refresh')
        );

        http.expectNone(
            endpoint('CUSTOMER', 'refresh')
        );

        http.expectOne(
            endpoint('PLATFORM', 'refresh')
        ).flush({
            ...responses.PLATFORM,
            accessToken: 'renewed-platform-token'
        });

        const retry = http.expectOne(
            tenantsUrl
        );

        expect(
            retry.request.headers.get(
                'Authorization'
            )
        ).toBe('Bearer renewed-platform-token');

        retry.flush([]);

        expect(next).toHaveBeenCalledTimes(1);

        expect(error).not.toHaveBeenCalled();

        expect(
            auth.getAccessToken('TENANT')
        ).toBe('tenant-token');

        expect(
            auth.getAccessToken('CUSTOMER')
        ).toBe('customer-token');
    });

    it('should not refresh on HTTP 403', () => {

        authenticate('PLATFORM');

        const error = vi.fn();

        client.get(tenantsUrl, {
            context: withAuthenticationContext(
                'PLATFORM'
            )
        }).subscribe({
            error
        });

        http.expectOne(
            tenantsUrl
        ).flush({}, {
            status: 403,
            statusText: 'Forbidden'
        });

        http.expectNone(() => true);

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            auth.isAuthenticated('PLATFORM')
        ).toBe(true);
    });

    it('should preserve request body and method after platform refresh', () => {

        authenticate('PLATFORM');

        const body = {
            name: 'Spa Teste',
            slug: 'spa-teste',
            timezone: 'America/Sao_Paulo'
        };

        const next = vi.fn();

        client.post(
            tenantsUrl,
            body,
            {
                context: withAuthenticationContext(
                    'PLATFORM'
                )
            }
        ).subscribe({
            next
        });

        const original = http.expectOne(
            tenantsUrl
        );

        expect(original.request.method).toBe('POST');

        original.flush({}, {
            status: 401,
            statusText: 'Unauthorized'
        });

        flushCsrf();

        http.expectOne(
            endpoint('PLATFORM', 'refresh')
        ).flush({
            ...responses.PLATFORM,
            accessToken: 'renewed-platform-token'
        });

        const retry = http.expectOne(
            tenantsUrl
        );

        expect(retry.request.method).toBe('POST');

        expect(retry.request.body).toEqual(body);

        expect(
            retry.request.headers.get(
                'Authorization'
            )
        ).toBe('Bearer renewed-platform-token');

        retry.flush({
            id: tenantId,
            ...body
        });

        expect(next).toHaveBeenCalledTimes(1);
    });

    it('should not retry after platform session invalidation', () => {

        authenticate('PLATFORM');

        const error = vi.fn();

        client.get(tenantsUrl, {
            context: withAuthenticationContext(
                'PLATFORM'
            )
        }).subscribe({
            error
        });

        http.expectOne(
            tenantsUrl
        ).flush({}, {
            status: 401,
            statusText: 'Unauthorized'
        });

        flushCsrf();

        const refresh = http.expectOne(
            endpoint('PLATFORM', 'refresh')
        );

        auth.clearSession('PLATFORM');

        refresh.flush({
            ...responses.PLATFORM,
            accessToken: 'obsolete-token'
        });

        http.expectNone(tenantsUrl);

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            auth.getAccessToken('PLATFORM')
        ).toBeNull();
    });

    it('should block explicit platform requests during logout', () => {

        authenticate('PLATFORM');

        auth.logout('PLATFORM').subscribe();

        flushCsrf();

        const logout = http.expectOne(
            endpoint('PLATFORM', 'logout')
        );

        const error = vi.fn();

        client.get(tenantsUrl, {
            context: withAuthenticationContext(
                'PLATFORM'
            )
        }).subscribe({
            error
        });

        http.expectNone(tenantsUrl);

        expect(error).toHaveBeenCalledTimes(1);

        logout.flush(null);
    });

    it('should allow tenant settings with explicit TENANT context', () => {

        authenticate('TENANT');
        authenticate('PLATFORM');

        const url =
            `${tenantsUrl}/${tenantId}/settings`;

        client.get(url, {
            context: withAuthenticationContext(
                'TENANT'
            )
        }).subscribe();

        const request = http.expectOne(url);

        expect(
            request.request.headers.get(
                'Authorization'
            )
        ).toBe('Bearer tenant-token');

        request.flush({});
    });
});
