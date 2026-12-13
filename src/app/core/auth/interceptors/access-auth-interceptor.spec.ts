import { TestBed } from '@angular/core/testing';

import {
    HttpClient,
    HttpErrorResponse,
    provideHttpClient,
    withInterceptors
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import { provideRouter } from '@angular/router';

import { vi } from 'vitest';

import {
    environment
} from '../../../../environments/environment';

import { AuthService } from '../services/auth';

import {
    AuthenticationContext,
    AUTH_CONTEXT_ROUTES,
    AuthResponse
} from '../models/auth';

import {
    withAuthenticationContext
} from '../context/authentication-context';

import {
    authInterceptor,
    resolveApiContext,
    resolveRequestContext
} from './auth-interceptor';

describe('AccessAuthInterceptor', () => {

    let http: HttpTestingController;

    let client: HttpClient;

    let auth: AuthService;

    const api = environment.apiUrl;

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const otherTenantId =
        '22222222-2222-4222-8222-222222222222';

    const userId =
        '33333333-3333-4333-8333-333333333333';

    const roleId =
        '44444444-4444-4444-8444-444444444444';

    const platformBase =
        `${api}/access/platform`;

    const tenantBase =
        `${api}/access/tenants/${tenantId}`;

    const contexts: readonly AuthenticationContext[] = [

        'PLATFORM',

        'TENANT',

        'CUSTOMER'
    ];

    const responses: Record<
        AuthenticationContext,
        AuthResponse
    > = {

        PLATFORM: {

            accessToken: 'platform-token',

            tokenType: 'Bearer',

            userId: 'platform-user',

            tenantId: null,

            fullName: 'Platform Test',

            email: 'platform@example.invalid',

            role: 'PLATFORM_OWNER',

            context: 'PLATFORM'
        },

        TENANT: {

            accessToken: 'tenant-token',

            tokenType: 'Bearer',

            userId: 'tenant-user',

            tenantId,

            fullName: 'Tenant Test',

            email: 'tenant@example.invalid',

            role: 'TENANT_OWNER',

            context: 'TENANT'
        },

        CUSTOMER: {

            accessToken: 'customer-token',

            tokenType: 'Bearer',

            userId: 'customer-user',

            tenantId: null,

            fullName: 'Customer Test',

            email: 'customer@example.invalid',

            role: 'CUSTOMER',

            context: 'CUSTOMER'
        }
    };

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [

                provideRouter([]),

                provideHttpClient(
                    withInterceptors([authInterceptor])
                ),

                provideHttpClientTesting()
            ]
        });

        http = TestBed.inject(HttpTestingController);

        client = TestBed.inject(HttpClient);

        auth = TestBed.inject(AuthService);
    });

    afterEach(() => {

        http.verify();

        vi.restoreAllMocks();
    });

    function endpoint(
        context: AuthenticationContext,
        operation: string
    ): string {

        return `${api}${AUTH_CONTEXT_ROUTES[context].endpoint}/${operation}`;
    }

    function flushCsrf(): void {

        const request = http.expectOne(
            `${api}/auth/csrf`
        );

        expect(
            request.request.headers.has('Authorization')
        ).toBe(false);

        request.flush({

            headerName: 'X-XSRF-TOKEN',

            token: 'csrf-test-token'
        });
    }

    function authenticate(
        context: AuthenticationContext
    ): void {

        const response = responses[context];

        auth.login({

            email: response.email,

            password: 'TestPassword123!'

        }, context).subscribe();

        flushCsrf();

        http.expectOne(
            endpoint(context, 'login')
        ).flush(response);
    }

    function authenticateAll(): void {

        contexts.forEach(authenticate);
    }

    function expectLocalRejection(
        method: string,
        url: string,
        context: AuthenticationContext | null,
        expectedStatus: number
    ): void {

        const error = vi.fn();

        client.request(method, url, {

            context: context === null
                ? undefined
                : withAuthenticationContext(context)

        }).subscribe({ error });

        http.expectNone(url);

        http.expectNone(`${api}/auth/csrf`);

        expect(error).toHaveBeenCalledTimes(1);

        const response = error.mock.calls[0][0];

        expect(response).toBeInstanceOf(
            HttpErrorResponse
        );

        expect(response.status).toBe(expectedStatus);
    }

    const platformEndpoints = [

        ['GET', `${platformBase}/users`],

        ['GET', `${platformBase}/roles`],

        ['GET', `${platformBase}/permissions`],

        [
            'GET',
            `${platformBase}/roles/${roleId}/permissions`
        ],

        [
            'PUT',
            `${platformBase}/users/${userId}/role`
        ]

    ] as const;

    const tenantEndpoints = [

        ['GET', `${tenantBase}/users`],

        ['GET', `${tenantBase}/roles`],

        ['GET', `${tenantBase}/permissions`],

        [
            'GET',
            `${tenantBase}/roles/${roleId}/permissions`
        ],

        [
            'GET',
            `${tenantBase}/users/${userId}/roles`
        ],

        [
            'GET',
            `${tenantBase}/users/${userId}/permissions`
        ],

        ['POST', `${tenantBase}/roles`],

        [
            'PUT',
            `${tenantBase}/roles/${roleId}/permissions`
        ],

        [
            'POST',
            `${tenantBase}/users/${userId}/roles`
        ],

        [
            'DELETE',
            `${tenantBase}/users/${userId}/roles/${roleId}`
        ],

        [
            'PUT',
            `${tenantBase}/users/${userId}/permissions`
        ]

    ] as const;

    // =====================================================
    // ENDPOINTS GLOBAIS
    // =====================================================

    for (const [method, url] of platformEndpoints) {

        it(`should send PLATFORM token for ${method} ${url}`, () => {

            authenticateAll();

            client.request(method, url, {

                context: withAuthenticationContext('PLATFORM')

            }).subscribe();

            const request = http.expectOne(url);

            expect(request.request.method).toBe(method);

            expect(
                request.request.headers.get('Authorization')
            ).toBe('Bearer platform-token');

            request.flush({});
        });

        for (const context of [
            'TENANT',
            'CUSTOMER',
            null
        ] as const) {

            it(`should reject ${context} for ${method} ${url}`, () => {

                authenticateAll();

                expectLocalRejection(
                    method,
                    url,
                    context,
                    400
                );
            });
        }
    }

    // =====================================================
    // ENDPOINTS DOS ESTABELECIMENTOS
    // =====================================================

    for (const [method, url] of tenantEndpoints) {

        for (const context of [
            'PLATFORM',
            'TENANT'
        ] as const) {

            it(`should send ${context} token for ${method} ${url}`, () => {

                authenticateAll();

                client.request(method, url, {

                    context: withAuthenticationContext(context)

                }).subscribe();

                const request = http.expectOne(url);

                expect(request.request.method).toBe(method);

                expect(
                    request.request.headers.get('Authorization')
                ).toBe(
                    `Bearer ${responses[context].accessToken}`
                );

                request.flush({});
            });
        }

        for (const context of [
            'CUSTOMER',
            null
        ] as const) {

            it(`should reject ${context} for ${method} ${url}`, () => {

                authenticateAll();

                expectLocalRejection(
                    method,
                    url,
                    context,
                    400
                );
            });
        }
    }

    // =====================================================
    // ISOLAMENTO MULTI-TENANT
    // =====================================================

    it('should reject a different tenant locally', () => {

        authenticateAll();

        expectLocalRejection(

            'GET',

            `${api}/access/tenants/${otherTenantId}/users`,

            'TENANT',

            403
        );
    });

    it('should allow PLATFORM to request another tenant', () => {

        authenticateAll();

        const url =
            `${api}/access/tenants/${otherTenantId}/users`;

        client.get(url, {

            context: withAuthenticationContext('PLATFORM')

        }).subscribe();

        const request = http.expectOne(url);

        expect(
            request.request.headers.get('Authorization')
        ).toBe('Bearer platform-token');

        request.flush([]);
    });

    it('should not fall back to TENANT without PLATFORM session', () => {

        authenticate('TENANT');

        authenticate('CUSTOMER');

        expectLocalRejection(

            'GET',

            `${platformBase}/users`,

            'PLATFORM',

            401
        );
    });

    it('should not fall back to PLATFORM without TENANT session', () => {

        authenticate('PLATFORM');

        authenticate('CUSTOMER');

        expectLocalRejection(

            'GET',

            `${tenantBase}/users`,

            'TENANT',

            401
        );
    });

    // =====================================================
    // REQUISIÇÕES INVÁLIDAS
    // =====================================================

    const invalidEndpoints = [

        ['GET', `${api}/access`],

        ['GET', `${api}/access/unknown`],

        ['GET', `${platformBase}/unknown`],

        ['POST', `${platformBase}/users`],

        ['PATCH', `${tenantBase}/roles`],

        ['DELETE', `${tenantBase}/users`],

        ['GET', `${tenantBase}/users/`],

        ['GET', `${tenantBase}//users`],

        ['GET', `${tenantBase}/../users`],

        ['GET', `${tenantBase}/%75sers`],

        ['GET', `${tenantBase}/users;parameter=1`],

        ['GET', `${api}/access/tenants/invalid/users`]

    ] as const;

    for (const [method, url] of invalidEndpoints) {

        for (const context of [
            'PLATFORM',
            'TENANT',
            'CUSTOMER',
            null
        ] as const) {

            it(`should block ${method} ${url} with ${context}`, () => {

                authenticateAll();

                expectLocalRejection(
                    method,
                    url,
                    context,
                    400
                );
            });
        }
    }

    it('should reject manual Authorization with explicit context', () => {

        authenticateAll();

        const url = `${platformBase}/users`;

        const error = vi.fn();

        client.get(url, {

            context: withAuthenticationContext('PLATFORM'),

            headers: {

                Authorization: 'Bearer manual-token'
            }

        }).subscribe({ error });

        http.expectNone(url);

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            error.mock.calls[0][0].status
        ).toBe(400);
    });

    it('should reject manual Authorization without explicit context', () => {

        authenticateAll();

        const url = `${platformBase}/users`;

        const error = vi.fn();

        client.get(url, {

            headers: {

                Authorization: 'Bearer manual-token'
            }

        }).subscribe({ error });

        http.expectNone(url);

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            error.mock.calls[0][0].status
        ).toBe(400);
    });

    // =====================================================
    // RENOVAÇÃO DO TOKEN
    // =====================================================

    for (const context of [
        'PLATFORM',
        'TENANT'
    ] as const) {

        it(`should refresh only ${context} for access requests`, () => {

            authenticateAll();

            const url = `${tenantBase}/users`;

            client.get(url, {

                context: withAuthenticationContext(context)

            }).subscribe();

            http.expectOne(url).flush({}, {

                status: 401,

                statusText: 'Unauthorized'
            });

            flushCsrf();

            http.expectOne(
                endpoint(context, 'refresh')
            ).flush({

                ...responses[context],

                accessToken: `${context}-renewed-token`
            });

            const retry = http.expectOne(url);

            expect(
                retry.request.headers.get('Authorization')
            ).toBe(`Bearer ${context}-renewed-token`);

            retry.flush([]);

            contexts
                .filter(other => other !== context)
                .forEach(other => {

                    expect(
                        auth.getAccessToken(other)
                    ).toBe(responses[other].accessToken);

                    http.expectNone(
                        endpoint(other, 'refresh')
                    );
                });
        });
    }

    it('should not refresh after backend access denial', () => {

        authenticateAll();

        const url = `${tenantBase}/users`;

        const error = vi.fn();

        client.get(url, {

            context: withAuthenticationContext('TENANT')

        }).subscribe({ error });

        http.expectOne(url).flush({}, {

            status: 403,

            statusText: 'Forbidden'
        });

        http.expectNone(`${api}/auth/csrf`);

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            auth.isAuthenticated('TENANT')
        ).toBe(true);
    });

    it('should not retry after tenant session invalidation', () => {

        authenticateAll();

        const url = `${tenantBase}/users`;

        const error = vi.fn();

        client.get(url, {

            context: withAuthenticationContext('TENANT')

        }).subscribe({ error });

        const pending = http.expectOne(url);

        auth.clearSession('TENANT');

        pending.flush({}, {

            status: 401,

            statusText: 'Unauthorized'
        });

        http.expectNone(`${api}/auth/csrf`);

        http.expectNone(url);

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            auth.isAuthenticated('PLATFORM')
        ).toBe(true);
    });

    it('should preserve mutation body during refresh', () => {

        authenticateAll();

        const url =
            `${tenantBase}/roles/${roleId}/permissions`;

        const body = {

            permission: 'tenant.bookings.manage',

            enabled: true
        };

        client.put(url, body, {

            context: withAuthenticationContext('TENANT')

        }).subscribe();

        http.expectOne(url).flush({}, {

            status: 401,

            statusText: 'Unauthorized'
        });

        flushCsrf();

        http.expectOne(
            endpoint('TENANT', 'refresh')
        ).flush({

            ...responses.TENANT,

            accessToken: 'renewed-tenant-token'
        });

        const retry = http.expectOne(url);

        expect(retry.request.method).toBe('PUT');

        expect(retry.request.body).toEqual(body);

        expect(
            retry.request.headers.get('Authorization')
        ).toBe('Bearer renewed-tenant-token');

        retry.flush(null, {

            status: 204,

            statusText: 'No Content'
        });
    });

    // =====================================================
    // RESOLUÇÃO DOS CONTEXTOS
    // =====================================================

    it('should not infer TENANT for access destinations', () => {

        expect(
            resolveApiContext(`${platformBase}/users`)
        ).toBeNull();

        expect(
            resolveApiContext(`${tenantBase}/users`)
        ).toBeNull();
    });

    it('should resolve explicit PLATFORM for global access', () => {

        expect(
            resolveRequestContext(

                `${platformBase}/users`,

                'PLATFORM',

                'GET'
            )
        ).toBe('PLATFORM');
    });

    it('should reject a method outside the allowlist', () => {

        expect(
            resolveRequestContext(

                `${platformBase}/users`,

                'PLATFORM',

                'DELETE'
            )
        ).toBeNull();
    });
});
