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
    AUTH_CONTEXT_ROUTES,
    AuthenticationContext,
    AuthenticationRole,
    AuthResponse,
    TenantSelectionResponse
} from '../models/auth';

import {
    environment
} from '../../../../environments/environment';

describe('AuthService - Security Hardening', () => {

    let auth: AuthService;
    let http: HttpTestingController;

    const contexts: AuthenticationContext[] = [
        'PLATFORM',
        'TENANT',
        'CUSTOMER'
    ];

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const secondTenantId =
        '22222222-2222-4222-8222-222222222222';

    const credentials = {
        email: 'usuario@example.test',
        password: 'test-only-password'
    };

    const roles: Record<
        AuthenticationContext,
        AuthenticationRole
    > = {
        PLATFORM: 'PLATFORM_OWNER',
        TENANT: 'TENANT_OWNER',
        CUSTOMER: 'CUSTOMER'
    };

    function endpoint(
        context: AuthenticationContext,
        operation: string
    ): string {

        return environment.apiUrl
            + AUTH_CONTEXT_ROUTES[context].endpoint
            + '/'
            + operation;
    }

    function response(
        context: AuthenticationContext
    ): AuthResponse {

        return {
            accessToken: `access-token-${context}`,
            tokenType: 'Bearer',
            userId: `user-${context}`,
            tenantId: context === 'TENANT'
                ? tenantId
                : null,
            fullName: 'Usuario de teste',
            email: credentials.email,
            role: roles[context],
            context
        };
    }

    function selection(): TenantSelectionResponse {

        return {
            status: 'TENANT_SELECTION_REQUIRED',
            selectionToken: 'selection-token',
            expiresAt: new Date(
                Date.now() + 300_000
            ).toISOString(),
            tenants: [
                {
                    tenantId,
                    name: 'Spa A',
                    slug: 'spa-a',
                    role: 'TENANT_OWNER'
                },
                {
                    tenantId: secondTenantId,
                    name: 'Spa B',
                    slug: 'spa-b',
                    role: 'TENANT_ADMIN'
                }
            ]
        };
    }

    function flushCsrf(): void {

        const request = http.expectOne(
            `${environment.apiUrl}/auth/csrf`
        );

        expect(request.request.method).toBe('GET');
        expect(request.request.withCredentials).toBe(true);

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
        ).flush(response(context));

        expect(
            auth.isAuthenticated(context)
        ).toBe(true);
    }

    function beginTenantSelection(): void {

        auth.login(credentials, 'TENANT').subscribe({
            error: error => {
                throw error;
            }
        });

        flushCsrf();

        http.expectOne(
            endpoint('TENANT', 'login')
        ).flush(selection());

        expect(auth.tenantSelection()).not.toBeNull();
    }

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

    describe.each(contexts)(
        'Contexto %s',
        context => {

            it('deve rejeitar login recebido após invalidacao da sessao', () => {

                const next = vi.fn();
                const error = vi.fn();

                auth.login(credentials, context).subscribe({
                    next,
                    error
                });

                flushCsrf();

                const request = http.expectOne(
                    endpoint(context, 'login')
                );

                const originalGeneration =
                    auth.generation(context);

                auth.clearSession(context);

                const invalidatedGeneration =
                    auth.generation(context);

                expect(invalidatedGeneration)
                    .toBe(originalGeneration + 1);

                request.flush(response(context));

                expect(next).not.toHaveBeenCalled();

                expect(error).toHaveBeenCalledTimes(1);

                expect(
                    auth.isAuthenticated(context)
                ).toBe(false);

                expect(
                    auth.getAccessToken(context)
                ).toBeNull();

                expect(
                    auth.user(context)
                ).toBeNull();

                expect(
                    auth.status(context)
                ).toBe('anonymous');

                expect(
                    auth.generation(context)
                ).toBe(invalidatedGeneration);

                expect(auth.busy(context)).toBe(false);
            });

            it('deve preservar as sessoes dos outros contextos', () => {

                const otherContexts = contexts.filter(
                    item => item !== context
                );

                otherContexts.forEach(authenticate);

                const error = vi.fn();

                auth.login(credentials, context).subscribe({
                    error
                });

                flushCsrf();

                const request = http.expectOne(
                    endpoint(context, 'login')
                );

                auth.clearSession(context);

                request.flush(response(context));

                expect(error).toHaveBeenCalledTimes(1);

                for (const other of otherContexts) {

                    expect(
                        auth.isAuthenticated(other)
                    ).toBe(true);

                    expect(
                        auth.getAccessToken(other)
                    ).toBe(response(other).accessToken);
                }
            });

            it('deve rejeitar access token composto somente por espacos', () => {

                const error = vi.fn();

                auth.login(credentials, context).subscribe({
                    error
                });

                flushCsrf();

                http.expectOne(
                    endpoint(context, 'login')
                ).flush({
                    ...response(context),
                    accessToken: '   '
                });

                expect(error).toHaveBeenCalledTimes(1);

                expect(
                    auth.isAuthenticated(context)
                ).toBe(false);
            });

            it('deve rejeitar identificador de usuario malformado', () => {

                const error = vi.fn();

                auth.login(credentials, context).subscribe({
                    error
                });

                flushCsrf();

                http.expectOne(
                    endpoint(context, 'login')
                ).flush({
                    ...response(context),
                    userId: 123
                });

                expect(error).toHaveBeenCalledTimes(1);

                expect(
                    auth.isAuthenticated(context)
                ).toBe(false);
            });

            it('deve rejeitar resposta de login nula', () => {

                const error = vi.fn();

                auth.login(credentials, context).subscribe({
                    error
                });

                flushCsrf();

                http.expectOne(
                    endpoint(context, 'login')
                ).flush(null);

                expect(error).toHaveBeenCalledTimes(1);

                expect(
                    auth.getAccessToken(context)
                ).toBeNull();

                expect(auth.busy(context)).toBe(false);
            });

            it('deve rejeitar contexto explicito vazio', () => {

                const error = vi.fn();

                auth.login(credentials, context).subscribe({
                    error
                });

                flushCsrf();

                http.expectOne(
                    endpoint(context, 'login')
                ).flush({
                    ...response(context),
                    context: ''
                });

                expect(error).toHaveBeenCalledTimes(1);

                expect(
                    auth.isAuthenticated(context)
                ).toBe(false);
            });
        }
    );

    describe('Validacao defensiva do CSRF', () => {

        const invalidResponses = [
            {
                description: 'resposta nula',
                value: null
            },
            {
                description: 'resposta vazia',
                value: {}
            },
            {
                description: 'header ausente',
                value: {
                    token: 'csrf-token'
                }
            },
            {
                description: 'header numerico',
                value: {
                    headerName: 123,
                    token: 'csrf-token'
                }
            },
            {
                description: 'header nulo',
                value: {
                    headerName: null,
                    token: 'csrf-token'
                }
            },
            {
                description: 'token numerico',
                value: {
                    headerName: 'X-XSRF-TOKEN',
                    token: 123
                }
            },
            {
                description: 'token em branco',
                value: {
                    headerName: 'X-XSRF-TOKEN',
                    token: '   '
                }
            },
            {
                description: 'token com quebra de linha',
                value: {
                    headerName: 'X-XSRF-TOKEN',
                    token: 'token\r\ninvalid'
                }
            },
            {
                description: 'header nao autorizado',
                value: {
                    headerName: 'Authorization',
                    token: 'csrf-token'
                }
            }
        ];

        it.each(invalidResponses)(
            'deve rejeitar $description',
            ({ value }) => {

                const next = vi.fn();
                const error = vi.fn();

                auth.login(
                    credentials,
                    'TENANT'
                ).subscribe({
                    next,
                    error
                });

                http.expectOne(
                    `${environment.apiUrl}/auth/csrf`
                ).flush(value);

                http.expectNone(
                    endpoint('TENANT', 'login')
                );

                expect(next).not.toHaveBeenCalled();

                expect(error).toHaveBeenCalledTimes(1);

                expect(
                    error.mock.calls[0][0]
                ).toBeInstanceOf(Error);

                expect(
                    error.mock.calls[0][0].message
                ).toBe('Token CSRF inválido.');

                expect(
                    auth.isAuthenticated('TENANT')
                ).toBe(false);

                expect(
                    auth.busy('TENANT')
                ).toBe(false);
            }
        );
    });

    describe('Selecao de estabelecimento', () => {

        it('deve rejeitar selecao recebida apos invalidacao da sessao', () => {

            beginTenantSelection();

            const next = vi.fn();
            const error = vi.fn();

            auth.selectTenant(tenantId).subscribe({
                next,
                error
            });

            flushCsrf();

            const request = http.expectOne(
                endpoint('TENANT', 'select-tenant')
            );

            auth.clearSession('TENANT');

            const generation =
                auth.generation('TENANT');

            request.flush(response('TENANT'));

            expect(next).not.toHaveBeenCalled();

            expect(error).toHaveBeenCalledTimes(1);

            expect(
                auth.isAuthenticated('TENANT')
            ).toBe(false);

            expect(auth.tenantSelection()).toBeNull();

            expect(
                auth.generation('TENANT')
            ).toBe(generation);
        });

        it('deve rejeitar resposta de selecao obsoleta', () => {

            const error = vi.fn();

            auth.login(
                credentials,
                'TENANT'
            ).subscribe({
                error
            });

            flushCsrf();

            const request = http.expectOne(
                endpoint('TENANT', 'login')
            );

            auth.clearSession('TENANT');

            request.flush(selection());

            expect(error).toHaveBeenCalledTimes(1);

            expect(auth.tenantSelection()).toBeNull();
        });

        it('deve rejeitar estabelecimentos duplicados', () => {

            const error = vi.fn();
            const result = selection();

            auth.login(
                credentials,
                'TENANT'
            ).subscribe({
                error
            });

            flushCsrf();

            http.expectOne(
                endpoint('TENANT', 'login')
            ).flush({
                ...result,
                tenants: [
                    result.tenants[0],
                    result.tenants[0]
                ]
            });

            expect(error).toHaveBeenCalledTimes(1);

            expect(auth.tenantSelection()).toBeNull();
        });

        it('deve rejeitar estabelecimento com role global', () => {

            const error = vi.fn();
            const result = selection();

            auth.login(
                credentials,
                'TENANT'
            ).subscribe({
                error
            });

            flushCsrf();

            http.expectOne(
                endpoint('TENANT', 'login')
            ).flush({
                ...result,
                tenants: [
                    result.tenants[0],
                    {
                        ...result.tenants[1],
                        role: 'PLATFORM_OWNER'
                    }
                ]
            });

            expect(error).toHaveBeenCalledTimes(1);

            expect(auth.tenantSelection()).toBeNull();
        });

        it('deve rejeitar lista de estabelecimentos malformada', () => {

            const error = vi.fn();

            auth.login(
                credentials,
                'TENANT'
            ).subscribe({
                error
            });

            flushCsrf();

            http.expectOne(
                endpoint('TENANT', 'login')
            ).flush({
                ...selection(),
                tenants: null
            });

            expect(error).toHaveBeenCalledTimes(1);

            expect(auth.tenantSelection()).toBeNull();
        });

        it('deve rejeitar identificador numerico do tenant', () => {

            const error = vi.fn();

            auth.login(
                credentials,
                'TENANT'
            ).subscribe({
                error
            });

            flushCsrf();

            http.expectOne(
                endpoint('TENANT', 'login')
            ).flush({
                ...response('TENANT'),
                tenantId: 123
            });

            expect(error).toHaveBeenCalledTimes(1);

            expect(
                auth.isAuthenticated('TENANT')
            ).toBe(false);
        });
    });
});
