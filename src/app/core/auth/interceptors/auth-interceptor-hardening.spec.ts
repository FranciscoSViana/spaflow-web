import { TestBed } from '@angular/core/testing';

import {
    HttpClient,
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

import { authInterceptor } from './auth-interceptor';

import { AuthService } from '../services/auth';

import {
    AUTH_CONTEXT_ROUTES,
    AuthenticationContext,
    AuthResponse
} from '../models/auth';

import {
    environment
} from '../../../../environments/environment';

describe('AuthInterceptor - Security Hardening', () => {

    let client: HttpClient;
    let http: HttpTestingController;
    let auth: AuthService;

    const api = environment.apiUrl;

    const contexts: AuthenticationContext[] = [
        'PLATFORM',
        'TENANT',
        'CUSTOMER'
    ];

    const credentials = {
        email: 'usuario@example.test',
        password: 'test-only-password'
    };

    const unauthorized = {
        status: 401,
        statusText: 'Unauthorized'
    };

    const protectedUrls: Record<
        AuthenticationContext,
        string
    > = {
        PLATFORM: `${api}/platform/tenants`,
        TENANT: `${api}/customers`,
        CUSTOMER: `${api}/customer/bookings`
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
            tenantId:
                '11111111-1111-4111-8111-111111111111',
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

        const request = http.expectOne(
            `${api}/auth/csrf`
        );

        expect(request.request.method).toBe('GET');

        request.flush({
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

    describe.each(contexts)(
        'Contexto %s',
        context => {

            it('deve bloquear retry quando logout inicia durante refresh', () => {

                authenticate(context);

                const requestError = vi.fn();
                const requestNext = vi.fn();
                const logoutNext = vi.fn();

                const url = protectedUrls[context];

                client.get(url).subscribe({
                    next: requestNext,
                    error: requestError
                });

                const original = http.expectOne(url);

                expect(
                    original.request.headers.get(
                        'Authorization'
                    )
                ).toBe(
                    `Bearer ${responses[context].accessToken}`
                );

                original.flush({}, unauthorized);

                flushCsrf();

                const refresh = http.expectOne(
                    endpoint(context, 'refresh')
                );

                auth.logout(context).subscribe({
                    next: logoutNext,
                    error: error => {
                        throw error;
                    }
                });

                expect(auth.busy(context)).toBe(true);

                http.expectNone(
                    endpoint(context, 'logout')
                );

                refresh.flush({
                    ...responses[context],
                    accessToken: 'renewed-token'
                });

                http.expectNone(url);

                expect(
                    requestNext
                ).not.toHaveBeenCalled();

                expect(
                    requestError
                ).toHaveBeenCalledTimes(1);

                flushCsrf();

                http.expectOne(
                    endpoint(context, 'logout')
                ).flush(null);

                expect(
                    logoutNext
                ).toHaveBeenCalledTimes(1);

                expect(
                    auth.isAuthenticated(context)
                ).toBe(false);

                expect(
                    auth.getAccessToken(context)
                ).toBeNull();

                expect(auth.busy(context)).toBe(false);
            });

            it('deve bloquear novas requisicoes protegidas durante logout', () => {

                authenticate(context);

                auth.logout(context).subscribe({
                    error: error => {
                        throw error;
                    }
                });

                flushCsrf();

                const logout = http.expectOne(
                    endpoint(context, 'logout')
                );

                expect(auth.busy(context)).toBe(true);

                const next = vi.fn();
                const error = vi.fn();

                client.get(
                    protectedUrls[context]
                ).subscribe({
                    next,
                    error
                });

                http.expectNone(
                    protectedUrls[context]
                );

                expect(next).not.toHaveBeenCalled();

                expect(error).toHaveBeenCalledTimes(1);

                expect(
                    error.mock.calls[0][0].status
                ).toBe(401);

                logout.flush(null);

                expect(auth.busy(context)).toBe(false);
            });

            it('deve permitir requisicoes dos outros contextos durante logout', () => {

                contexts.forEach(authenticate);

                auth.logout(context).subscribe({
                    error: error => {
                        throw error;
                    }
                });

                flushCsrf();

                const logout = http.expectOne(
                    endpoint(context, 'logout')
                );

                const otherContexts = contexts.filter(
                    item => item !== context
                );

                for (const other of otherContexts) {

                    const next = vi.fn();

                    client.get(
                        protectedUrls[other]
                    ).subscribe({
                        next,
                        error: error => {
                            throw error;
                        }
                    });

                    const request = http.expectOne(
                        protectedUrls[other]
                    );

                    expect(
                        request.request.headers.get(
                            'Authorization'
                        )
                    ).toBe(
                        `Bearer ${responses[other].accessToken}`
                    );

                    request.flush([]);

                    expect(next).toHaveBeenCalledTimes(1);
                }

                logout.flush(null);

                expect(
                    auth.isAuthenticated(context)
                ).toBe(false);

                for (const other of otherContexts) {

                    expect(
                        auth.isAuthenticated(other)
                    ).toBe(true);

                    expect(
                        auth.getAccessToken(other)
                    ).toBe(responses[other].accessToken);
                }
            });

            it('deve bloquear requisicao protegida durante login pendente', () => {

                auth.login(credentials, context).subscribe({
                    error: error => {
                        throw error;
                    }
                });

                flushCsrf();

                const login = http.expectOne(
                    endpoint(context, 'login')
                );

                expect(auth.busy(context)).toBe(true);

                const error = vi.fn();

                client.get(
                    protectedUrls[context]
                ).subscribe({
                    error
                });

                http.expectNone(
                    protectedUrls[context]
                );

                expect(error).toHaveBeenCalledTimes(1);

                login.flush(responses[context]);

                expect(
                    auth.isAuthenticated(context)
                ).toBe(true);

                expect(auth.busy(context)).toBe(false);
            });
        }
    );

    it('deve permitir requisicao publica durante logout administrativo', () => {

        authenticate('TENANT');

        auth.logout('TENANT').subscribe({
            error: error => {
                throw error;
            }
        });

        flushCsrf();

        const logout = http.expectOne(
            endpoint('TENANT', 'logout')
        );

        const url = `${api}/public/spa-da-lu/services`;

        const next = vi.fn();

        client.get(url).subscribe({
            next,
            error: error => {
                throw error;
            }
        });

        const request = http.expectOne(url);

        expect(
            request.request.headers.has('Authorization')
        ).toBe(false);

        request.flush([]);

        expect(next).toHaveBeenCalledTimes(1);

        logout.flush(null);
    });

    it('deve bloquear multiplos retries quando logout aguarda refresh compartilhado', () => {

        authenticate('TENANT');

        const firstUrl = `${api}/customers?page=0`;
        const secondUrl = `${api}/customers?page=1`;

        const firstError = vi.fn();
        const secondError = vi.fn();

        client.get(firstUrl).subscribe({
            error: firstError
        });

        client.get(secondUrl).subscribe({
            error: secondError
        });

        http.expectOne(firstUrl)
            .flush({}, unauthorized);

        http.expectOne(secondUrl)
            .flush({}, unauthorized);

        flushCsrf();

        const refresh = http.expectOne(
            endpoint('TENANT', 'refresh')
        );

        auth.logout('TENANT').subscribe({
            error: error => {
                throw error;
            }
        });

        refresh.flush({
            ...responses.TENANT,
            accessToken: 'shared-renewed-token'
        });

        http.expectNone(firstUrl);
        http.expectNone(secondUrl);

        expect(firstError).toHaveBeenCalledTimes(1);
        expect(secondError).toHaveBeenCalledTimes(1);

        flushCsrf();

        http.expectOne(
            endpoint('TENANT', 'logout')
        ).flush(null);

        expect(
            auth.isAuthenticated('TENANT')
        ).toBe(false);
    });
});
