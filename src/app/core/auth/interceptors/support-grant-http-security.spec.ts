import {
    TestBed
} from '@angular/core/testing';

import {
    HttpClient,
    HttpErrorResponse,
    HttpHeaders,
    provideHttpClient,
    withInterceptors
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    provideRouter
} from '@angular/router';

import {
    firstValueFrom
} from 'rxjs';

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
    AuthService
} from '../services/auth';

import {
    AUTH_CONTEXT_ROUTES,
    AuthenticationContext,
    AuthResponse
} from '../models/auth';

import {
    withAuthenticationContext
} from '../context/authentication-context';

import {
    isAccessApiDestination,
    isAccessContextAllowed,
    isSupportGrantEndpoint,
    isSupportGrantWriteEndpoint,
    resolveAccessEndpointPolicy
} from '../policies/access-endpoint.policy';

import {
    authInterceptor,
    resolveApiContext,
    resolveRequestContext
} from './auth-interceptor';

type AuthenticationFixture = AuthResponse & {
    readonly context: AuthenticationContext;
};

describe('SupportGrantHttpSecurity', () => {

    let client: HttpClient;
    let http: HttpTestingController;
    let auth: AuthService;

    const api = environment.apiUrl;

    const base =
        `${api}/access/platform/support-grants`;

    const catalogUrl = `${base}/permissions`;

    const grantId =
        '11111111-1111-4111-8111-111111111111';

    const tenantId =
        '22222222-2222-4222-8222-222222222222';

    const platformUserId =
        '33333333-3333-4333-8333-333333333333';

    const otherPlatformUserId =
        '44444444-4444-4444-8444-444444444444';

    const grantUrl = `${base}/${grantId}`;

    const revokeUrl = `${grantUrl}/revoke`;

    const csrfUrl = `${api}/auth/csrf`;

    const catalog = [
        {
            code: 'tenant.bookings.read',
            description: 'Consultar agendamentos'
        }
    ];

    const createPayload = {
        userId:
            '55555555-5555-4555-8555-555555555555',
        tenantId,
        reason: 'Suporte técnico',
        expiresAt: '2026-12-15T12:00:00Z',
        permissionCodes: [
            'tenant.bookings.read'
        ]
    };

    const platformResponse: AuthenticationFixture = {
        accessToken: 'platform-token',
        tokenType: 'Bearer',
        userId: platformUserId,
        tenantId: null,
        fullName: 'Platform Owner',
        email: 'platform@example.invalid',
        role: 'PLATFORM_OWNER',
        context: 'PLATFORM'
    };

    const tenantResponse: AuthenticationFixture = {
        accessToken: 'tenant-token',
        tokenType: 'Bearer',
        userId:
            '66666666-6666-4666-8666-666666666666',
        tenantId,
        fullName: 'Tenant Owner',
        email: 'tenant@example.invalid',
        role: 'TENANT_OWNER',
        context: 'TENANT'
    };

    const customerResponse: AuthenticationFixture = {
        accessToken: 'customer-token',
        tokenType: 'Bearer',
        userId:
            '77777777-7777-4777-8777-777777777777',
        tenantId: null,
        fullName: 'Customer',
        email: 'customer@example.invalid',
        role: 'CUSTOMER',
        context: 'CUSTOMER'
    };

    function authEndpoint(
        context: AuthenticationContext,
        operation: string
    ): string {

        return `${api}${AUTH_CONTEXT_ROUTES[context].endpoint}/${operation}`;
    }

    function flushCsrf(): void {

        const request = http.expectOne(csrfUrl);

        expect(
            request.request.headers.has('Authorization')
        ).toBe(false);

        request.flush({
            headerName: 'X-XSRF-TOKEN',
            token: 'csrf-test-token'
        });
    }

    function authenticate(
        response: AuthenticationFixture
    ): void {

        const context = response.context;

        auth.login({
            email: response.email,
            password: 'TestPassword123!'
        }, context).subscribe();

        flushCsrf();

        http.expectOne(
            authEndpoint(context, 'login')
        ).flush(response);
    }

    function expectNoSupportRequests(): void {

        http.expectNone(
            request =>
                request.url === base
                || request.url.startsWith(`${base}/`)
        );
    }

    function expectNoRefreshRequests(): void {

        http.expectNone(csrfUrl);

        http.expectNone(
            authEndpoint('PLATFORM', 'refresh')
        );

        http.expectNone(
            authEndpoint('TENANT', 'refresh')
        );

        http.expectNone(
            authEndpoint('CUSTOMER', 'refresh')
        );
    }

    function sendWrite(
        method: string,
        url: string
    ): Promise<unknown> {

        return firstValueFrom(
            client.request(method, url, {
                context:
                    withAuthenticationContext('PLATFORM'),
                body: method === 'POST'
                    ? createPayload
                    : null
            })
        );
    }

    function sendRead(
        url: string = catalogUrl
    ): Promise<unknown> {

        return firstValueFrom(
            client.get(url, {
                context:
                    withAuthenticationContext('PLATFORM')
            })
        );
    }

    function flushPlatformRefresh(): void {

        flushCsrf();

        http.expectOne(
            authEndpoint('PLATFORM', 'refresh')
        ).flush({
            ...platformResponse,
            accessToken: 'refreshed-platform-token'
        });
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

        http = TestBed.inject(
            HttpTestingController
        );

        auth = TestBed.inject(AuthService);
    });

    afterEach(() => {

        http.verify();

        vi.restoreAllMocks();
    });

    // =====================================================
    // 1. POLÍTICA DE ENDPOINTS
    // =====================================================

    describe('Endpoint policy', () => {

        const validEndpoints = [
            {
                method: 'GET',
                url: catalogUrl,
                write: false
            },
            {
                method: 'GET',
                url: base,
                write: false
            },
            {
                method: 'GET',
                url: grantUrl,
                write: false
            },
            {
                method: 'POST',
                url: base,
                write: true
            },
            {
                method: 'PATCH',
                url: revokeUrl,
                write: true
            }
        ];

        it.each(validEndpoints)(
            'deve reconhecer $method $url',
            ({ method, url, write }) => {

                expect(
                    isAccessApiDestination(url)
                ).toBe(true);

                expect(
                    resolveAccessEndpointPolicy(url, method)
                ).toEqual({
                    scope: 'PLATFORM',
                    tenantId: null
                });

                expect(
                    isSupportGrantEndpoint(url, method)
                ).toBe(true);

                expect(
                    isSupportGrantWriteEndpoint(url, method)
                ).toBe(write);
            }
        );

        it('deve aceitar parâmetros de consulta', () => {

            const url =
                `${base}?page=0&size=20&status=ACTIVE`;

            expect(
                resolveAccessEndpointPolicy(url, 'GET')
            ).toEqual({
                scope: 'PLATFORM',
                tenantId: null
            });
        });

        it('deve exigir contexto explícito no catálogo', () => {

            expect(
                resolveApiContext(catalogUrl)
            ).toBeNull();

            expect(
                resolveRequestContext(
                    catalogUrl,
                    null,
                    'GET'
                )
            ).toBeNull();
        });

        it('deve aceitar contexto PLATFORM', () => {

            expect(
                resolveRequestContext(
                    catalogUrl,
                    'PLATFORM',
                    'GET'
                )
            ).toBe('PLATFORM');
        });

        it.each([
            'TENANT',
            'CUSTOMER'
        ] as const)(
            'deve rejeitar contexto %s',
            context => {

                const policy =
                    resolveAccessEndpointPolicy(
                        catalogUrl,
                        'GET'
                    );

                if (policy === null) {
                    throw new Error(
                        'Política do catálogo não encontrada'
                    );
                }

                expect(
                    isAccessContextAllowed(policy, context)
                ).toBe(false);

                expect(
                    resolveRequestContext(
                        catalogUrl,
                        context,
                        'GET'
                    )
                ).toBeNull();
            }
        );

        const invalidEndpoints = [
            {
                method: 'POST',
                url: catalogUrl
            },
            {
                method: 'PUT',
                url: catalogUrl
            },
            {
                method: 'PATCH',
                url: catalogUrl
            },
            {
                method: 'DELETE',
                url: catalogUrl
            },
            {
                method: 'HEAD',
                url: catalogUrl
            },
            {
                method: 'OPTIONS',
                url: catalogUrl
            },
            {
                method: 'get',
                url: catalogUrl
            },
            {
                method: 'GET',
                url: `${catalogUrl}/`
            },
            {
                method: 'GET',
                url: `${catalogUrl}/unknown`
            },
            {
                method: 'GET',
                url: `${base}/unknown`
            },
            {
                method: 'GET',
                url: `${base}/%70ermissions`
            },
            {
                method: 'GET',
                url: `${base}/%2570ermissions`
            },
            {
                method: 'GET',
                url: `${base}//permissions`
            },
            {
                method: 'GET',
                url: `${base}/./permissions`
            },
            {
                method: 'GET',
                url: `${base}/other/../permissions`
            },
            {
                method: 'GET',
                url: `${base}/permissions;test=1`
            },
            {
                method: 'GET',
                url: `${base}\\permissions`
            },
            {
                method: 'GET',
                url: `${base}/PERMISSIONS`
            },
            {
                method: 'GET',
                url: `${base}/00000000-0000-0000-0000-000000000000`
            },
            {
                method: 'PATCH',
                url: `${base}/00000000-0000-0000-0000-000000000000/revoke`
            },
            {
                method: 'DELETE',
                url: grantUrl
            },
            {
                method: 'POST',
                url: revokeUrl
            },
            {
                method: 'GET',
                url: revokeUrl
            }
        ];

        it.each(invalidEndpoints)(
            'deve rejeitar $method $url',
            ({ method, url }) => {

                expect(
                    resolveAccessEndpointPolicy(url, method)
                ).toBeNull();

                expect(
                    isSupportGrantEndpoint(url, method)
                ).toBe(false);

                expect(
                    isSupportGrantWriteEndpoint(url, method)
                ).toBe(false);
            }
        );

        it('não deve classificar escrita de papéis como suporte', () => {

            const url =
                `${api}/access/platform/users/${platformUserId}/role`;

            expect(
                resolveAccessEndpointPolicy(url, 'PUT')
            ).not.toBeNull();

            expect(
                isSupportGrantWriteEndpoint(url, 'PUT')
            ).toBe(false);
        });

        it('não deve classificar criação de papel de tenant como suporte', () => {

            const url =
                `${api}/access/tenants/${tenantId}/roles`;

            expect(
                resolveAccessEndpointPolicy(url, 'POST')
            ).toEqual({
                scope: 'TENANT',
                tenantId
            });

            expect(
                isSupportGrantWriteEndpoint(url, 'POST')
            ).toBe(false);
        });
    });

    // =====================================================
    // 2. ISOLAMENTO DO CONTEXTO HTTP
    // =====================================================

    describe('Authentication context', () => {

        it('deve utilizar exclusivamente o token PLATFORM', async () => {

            authenticate(platformResponse);
            authenticate(tenantResponse);
            authenticate(customerResponse);

            const result = sendRead();

            const request =
                http.expectOne(catalogUrl);

            expect(
                request.request.headers.get('Authorization')
            ).toBe('Bearer platform-token');

            request.flush(catalog);

            await expect(result).resolves.toEqual(catalog);
        });

        it.each([
            'TENANT',
            'CUSTOMER'
        ] as const)(
            'deve bloquear catálogo no contexto %s',
            async context => {

                authenticate(platformResponse);
                authenticate(tenantResponse);
                authenticate(customerResponse);

                await expect(
                    firstValueFrom(
                        client.get(catalogUrl, {
                            context:
                                withAuthenticationContext(context)
                        })
                    )
                ).rejects.toMatchObject({
                    status: 400
                });

                expectNoSupportRequests();
                expectNoRefreshRequests();
            }
        );

        it('deve bloquear catálogo sem contexto explícito', async () => {

            authenticate(platformResponse);

            await expect(
                firstValueFrom(
                    client.get(catalogUrl)
                )
            ).rejects.toMatchObject({
                status: 400
            });

            expectNoSupportRequests();
            expectNoRefreshRequests();
        });

        it('deve bloquear catálogo sem sessão PLATFORM', async () => {

            authenticate(tenantResponse);
            authenticate(customerResponse);

            await expect(
                sendRead()
            ).rejects.toMatchObject({
                status: 401
            });

            expectNoSupportRequests();
            expectNoRefreshRequests();
        });

        it('deve bloquear autorização manual conflitante', async () => {

            authenticate(platformResponse);

            await expect(
                firstValueFrom(
                    client.get(catalogUrl, {
                        context:
                            withAuthenticationContext('PLATFORM'),
                        headers: new HttpHeaders({
                            Authorization: 'Bearer external-token'
                        })
                    })
                )
            ).rejects.toMatchObject({
                status: 400
            });

            expectNoSupportRequests();
        });

        it('deve bloquear método desconhecido no catálogo', async () => {

            authenticate(platformResponse);

            await expect(
                firstValueFrom(
                    client.post(catalogUrl, {}, {
                        context:
                            withAuthenticationContext('PLATFORM')
                    })
                )
            ).rejects.toMatchObject({
                status: 400
            });

            expectNoSupportRequests();
        });

        it('deve bloquear caminho de suporte desconhecido', async () => {

            authenticate(platformResponse);

            await expect(
                sendRead(`${base}/unknown`)
            ).rejects.toMatchObject({
                status: 400
            });

            expectNoSupportRequests();
        });

        it('deve bloquear catálogo com codificação de caminho', async () => {

            authenticate(platformResponse);

            await expect(
                sendRead(`${base}/%70ermissions`)
            ).rejects.toMatchObject({
                status: 400
            });

            expectNoSupportRequests();
        });
    });

    // =====================================================
    // 3. ESCRITAS SEM REPETIÇÃO AUTOMÁTICA
    // =====================================================

    describe('Support grant writes', () => {

        const writes = [
            {
                method: 'POST',
                url: base
            },
            {
                method: 'PATCH',
                url: revokeUrl
            }
        ];

        const errorStatuses = [
            400,
            401,
            403,
            404,
            408,
            409,
            429,
            500,
            502,
            503,
            504
        ];

        const scenarios = writes.flatMap(
            write => errorStatuses.map(
                status => ({
                    ...write,
                    status
                })
            )
        );

        it.each(scenarios)(
            'não deve repetir $method após HTTP $status',
            async ({ method, url, status }) => {

                authenticate(platformResponse);

                const refreshSpy =
                    vi.spyOn(auth, 'refresh');

                const result = sendWrite(method, url);

                const assertion = expect(result)
                    .rejects.toMatchObject({
                        status
                    });

                const request = http.expectOne(url);

                expect(
                    request.request.method
                ).toBe(method);

                expect(
                    request.request.headers.get('Authorization')
                ).toBe('Bearer platform-token');

                request.flush(null, {
                    status,
                    statusText: 'Request failed'
                });

                await assertion;

                expect(refreshSpy)
                    .not.toHaveBeenCalled();

                expectNoSupportRequests();
                expectNoRefreshRequests();
            }
        );

        it.each(writes)(
            'não deve repetir $method após erro de rede',
            async ({ method, url }) => {

                authenticate(platformResponse);

                const refreshSpy =
                    vi.spyOn(auth, 'refresh');

                const result = sendWrite(method, url);

                const assertion = expect(result)
                    .rejects.toMatchObject({
                        status: 0
                    });

                http.expectOne(url).error(
                    new ProgressEvent('error')
                );

                await assertion;

                expect(refreshSpy)
                    .not.toHaveBeenCalled();

                expectNoSupportRequests();
                expectNoRefreshRequests();
            }
        );

        it.each(writes)(
            'não deve repetir $method mesmo com token atualizado',
            async ({ method, url }) => {

                authenticate(platformResponse);

                const refreshSpy =
                    vi.spyOn(auth, 'refresh');

                const result = sendWrite(method, url);

                const assertion = expect(result)
                    .rejects.toMatchObject({
                        status: 401
                    });

                const original = http.expectOne(url);

                vi.spyOn(
                    auth,
                    'getAccessToken'
                ).mockReturnValue(
                    'updated-platform-token'
                );

                original.flush(null, {
                    status: 401,
                    statusText: 'Unauthorized'
                });

                await assertion;

                expect(refreshSpy)
                    .not.toHaveBeenCalled();

                expectNoSupportRequests();
                expectNoRefreshRequests();
            }
        );

        it('deve entregar resposta 201 da criação', async () => {

            authenticate(platformResponse);

            const result = sendWrite('POST', base);

            const response = {
                id: grantId
            };

            http.expectOne(base).flush(response, {
                status: 201,
                statusText: 'Created'
            });

            await expect(result).resolves.toEqual(response);

            expectNoSupportRequests();
            expectNoRefreshRequests();
        });

        it('deve entregar resposta 204 da revogação', async () => {

            authenticate(platformResponse);

            const result = sendWrite('PATCH', revokeUrl);

            http.expectOne(revokeUrl).flush(null, {
                status: 204,
                statusText: 'No Content'
            });

            await expect(result).resolves.toBeNull();

            expectNoSupportRequests();
            expectNoRefreshRequests();
        });
    });

    // =====================================================
    // 4. RENOVAÇÃO CONTROLADA DE LEITURAS
    // =====================================================

    describe('Support grant reads', () => {

        it.each([
            catalogUrl,
            base,
            grantUrl
        ])(
            'deve renovar autenticação para GET %s',
            async url => {

                authenticate(platformResponse);

                const result = sendRead(url);

                const original = http.expectOne(url);

                original.flush(null, {
                    status: 401,
                    statusText: 'Unauthorized'
                });

                flushPlatformRefresh();

                const retried = http.expectOne(url);

                expect(
                    retried.request.headers.get('Authorization')
                ).toBe('Bearer refreshed-platform-token');

                retried.flush(catalog);

                await expect(result).resolves.toEqual(catalog);

                expectNoSupportRequests();
                expectNoRefreshRequests();
            }
        );

        it('deve reutilizar token atualizado em uma leitura', async () => {

            authenticate(platformResponse);

            const refreshSpy =
                vi.spyOn(auth, 'refresh');

            const result = sendRead();

            const original =
                http.expectOne(catalogUrl);

            vi.spyOn(
                auth,
                'getAccessToken'
            ).mockReturnValue(
                'updated-platform-token'
            );

            original.flush(null, {
                status: 401,
                statusText: 'Unauthorized'
            });

            const retried =
                http.expectOne(catalogUrl);

            expect(
                retried.request.headers.get('Authorization')
            ).toBe('Bearer updated-platform-token');

            retried.flush(catalog);

            await expect(result).resolves.toEqual(catalog);

            expect(refreshSpy)
                .not.toHaveBeenCalled();

            expectNoSupportRequests();
            expectNoRefreshRequests();
        });

        it('não deve repetir GET mais de uma vez', async () => {

            authenticate(platformResponse);

            const refreshSpy =
                vi.spyOn(auth, 'refresh');

            const result = sendRead();

            const assertion = expect(result)
                .rejects.toMatchObject({
                    status: 401
                });

            http.expectOne(catalogUrl).flush(null, {
                status: 401,
                statusText: 'Unauthorized'
            });

            flushPlatformRefresh();

            http.expectOne(catalogUrl).flush(null, {
                status: 401,
                statusText: 'Unauthorized'
            });

            await assertion;

            expect(refreshSpy)
                .toHaveBeenCalledTimes(1);

            expectNoSupportRequests();
            expectNoRefreshRequests();
        });

        it.each([
            403,
            404,
            429,
            500,
            503
        ])(
            'não deve renovar GET após HTTP %s',
            async status => {

                authenticate(platformResponse);

                const refreshSpy =
                    vi.spyOn(auth, 'refresh');

                const result = sendRead();

                const assertion = expect(result)
                    .rejects.toMatchObject({
                        status
                    });

                http.expectOne(catalogUrl).flush(null, {
                    status,
                    statusText: 'Request failed'
                });

                await assertion;

                expect(refreshSpy)
                    .not.toHaveBeenCalled();

                expectNoSupportRequests();
                expectNoRefreshRequests();
            }
        );
    });

    // =====================================================
    // 5. PROTEÇÃO CONTRA SESSÕES ANTIGAS
    // =====================================================

    describe('Stale authentication session', () => {

        it('deve descartar catálogo após mudança da geração', async () => {

            authenticate(platformResponse);

            const generation =
                auth.generation('PLATFORM');

            const result = sendRead();

            const assertion = expect(result)
                .rejects.toMatchObject({
                    status: 0,
                    statusText: 'Authentication session changed'
                });

            const request =
                http.expectOne(catalogUrl);

            vi.spyOn(
                auth,
                'generation'
            ).mockReturnValue(
                generation + 1
            );

            request.flush(catalog);

            await assertion;

            expectNoSupportRequests();
        });

        it('deve descartar criação após mudança da geração', async () => {

            authenticate(platformResponse);

            const generation =
                auth.generation('PLATFORM');

            const result = sendWrite('POST', base);

            const assertion = expect(result)
                .rejects.toMatchObject({
                    status: 0,
                    statusText: 'Authentication session changed'
                });

            const request = http.expectOne(base);

            vi.spyOn(
                auth,
                'generation'
            ).mockReturnValue(
                generation + 1
            );

            request.flush({
                id: grantId
            }, {
                status: 201,
                statusText: 'Created'
            });

            await assertion;

            expectNoSupportRequests();
            expectNoRefreshRequests();
        });

        it('deve descartar revogação após mudança da geração', async () => {

            authenticate(platformResponse);

            const generation =
                auth.generation('PLATFORM');

            const result = sendWrite('PATCH', revokeUrl);

            const assertion = expect(result)
                .rejects.toMatchObject({
                    status: 0,
                    statusText: 'Authentication session changed'
                });

            const request = http.expectOne(revokeUrl);

            vi.spyOn(
                auth,
                'generation'
            ).mockReturnValue(
                generation + 1
            );

            request.flush(null, {
                status: 204,
                statusText: 'No Content'
            });

            await assertion;

            expectNoSupportRequests();
        });

        it('deve descartar resposta após perda de autenticação', async () => {

            authenticate(platformResponse);

            const result = sendRead();

            const assertion = expect(result)
                .rejects.toBeInstanceOf(HttpErrorResponse);

            const request = http.expectOne(catalogUrl);

            vi.spyOn(
                auth,
                'isAuthenticated'
            ).mockReturnValue(false);

            request.flush(catalog);

            await assertion;

            expectNoSupportRequests();
        });

        it('deve descartar resposta de outro administrador', async () => {

            authenticate(platformResponse);

            const originalUser =
                auth.user('PLATFORM');

            if (!originalUser) {
                throw new Error(
                    'Sessão PLATFORM não encontrada'
                );
            }

            const result = sendRead();

            const assertion = expect(result)
                .rejects.toMatchObject({
                    status: 0
                });

            const request = http.expectOne(catalogUrl);

            vi.spyOn(
                auth,
                'user'
            ).mockReturnValue({
                ...originalUser,
                userId: otherPlatformUserId
            });

            request.flush(catalog);

            await assertion;

            expectNoSupportRequests();
        });

        it('não deve renovar leitura de sessão substituída', async () => {

            authenticate(platformResponse);

            const generation =
                auth.generation('PLATFORM');

            const refreshSpy =
                vi.spyOn(auth, 'refresh');

            const result = sendRead();

            const assertion = expect(result)
                .rejects.toMatchObject({
                    status: 0
                });

            const request = http.expectOne(catalogUrl);

            vi.spyOn(
                auth,
                'generation'
            ).mockReturnValue(
                generation + 1
            );

            request.flush(null, {
                status: 401,
                statusText: 'Unauthorized'
            });

            await assertion;

            expect(refreshSpy)
                .not.toHaveBeenCalled();

            expectNoSupportRequests();
            expectNoRefreshRequests();
        });

        it('deve descartar resposta após mudança durante a repetição do GET', async () => {

            authenticate(platformResponse);

            const result = sendRead();

            const assertion = expect(result)
                .rejects.toMatchObject({
                    status: 0
                });

            http.expectOne(catalogUrl).flush(null, {
                status: 401,
                statusText: 'Unauthorized'
            });

            flushPlatformRefresh();

            const retried = http.expectOne(catalogUrl);

            const generation =
                auth.generation('PLATFORM');

            vi.spyOn(
                auth,
                'generation'
            ).mockReturnValue(
                generation + 1
            );

            retried.flush(catalog);

            await assertion;

            expectNoSupportRequests();
            expectNoRefreshRequests();
        });
    });
});
