import { TestBed } from '@angular/core/testing';

import {
    HttpErrorResponse,
    provideHttpClient
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import { Observable } from 'rxjs';

import { vi } from 'vitest';

import {
    environment
} from '../../../../environments/environment';

import {
    AUTHENTICATION_CONTEXT
} from '../../../core/auth/context/authentication-context';

import {
    PlatformAccessContext,
    TenantAccessContext
} from '../models/access-context.model';

import {
    AccessQueryService
} from './access-query.service';

describe('AccessQueryService', () => {

    let service: AccessQueryService;

    let http: HttpTestingController;

    const base = `${environment.apiUrl}/access`;

    const tenantId =
        'abcdef12-1234-4321-abcd-abcdef123451';

    const otherTenantId =
        'abcdef12-1234-4321-abcd-abcdef123452';

    const userId =
        'abcdef12-1234-4321-abcd-abcdef123453';

    const roleId =
        'abcdef12-1234-4321-abcd-abcdef123454';

    const otherResourceId =
        'abcdef12-1234-4321-abcd-abcdef123455';

    const tenantBase =
        `${base}/tenants/${tenantId}`;

    const platformBase =
        `${base}/platform`;

    const platformContext: PlatformAccessContext = {

        authenticationContext: 'PLATFORM'
    };

    const tenantContext: TenantAccessContext = {

        authenticationContext: 'TENANT',

        tenantId
    };

    const platformTenantContext: TenantAccessContext = {

        authenticationContext: 'PLATFORM',

        tenantId
    };

    const user = {

        id: userId,

        fullName: 'Usuário Teste',

        email: 'user@example.test',

        userStatus: 'ACTIVE',

        emailVerified: true,

        membershipStatus: 'ACTIVE',

        membershipRole: 'TENANT_OWNER'
    };

    const pageResponse = {

        content: [user],

        page: 0,

        size: 20,

        totalElements: 1,

        totalPages: 1
    };

    const tenantRole = {

        id: roleId,

        tenantId,

        code: 'BOOKING_MANAGER',

        displayName: 'Gestor de agendamentos',

        systemRole: false,

        protectedRole: false
    };

    const platformRole = {

        ...tenantRole,

        tenantId: null,

        code: 'PLATFORM_OWNER',

        displayName: 'Administrador global',

        systemRole: true,

        protectedRole: true
    };

    const tenantPermission = {

        code: 'tenant.bookings.manage',

        description: 'Gerenciar agendamentos',

        scope: 'TENANT'
    };

    const platformPermission = {

        code: 'platform.users.manage',

        description: 'Gerenciar usuários',

        scope: 'PLATFORM'
    };

    const tenantRolePermissions = {

        tenantId,

        roleId,

        permissions: [tenantPermission]
    };

    const platformRolePermissions = {

        tenantId: null,

        roleId,

        permissions: [platformPermission]
    };

    const userRoles = {

        tenantId,

        userId,

        roles: [tenantRole]
    };

    const userPermissions = {

        tenantId,

        userId,

        assignedPermissions: [tenantPermission],

        overrides: [{

            permissionCode: tenantPermission.code,

            description: tenantPermission.description,

            effect: 'DENY'
        }]
    };

    interface QueryCase {

        readonly name: string;

        readonly url: string;

        readonly paginated?: boolean;

        readonly execute: () => Observable<unknown>;

        readonly response: object;

        readonly invalidResponse: object;
    }

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(AccessQueryService);

        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {

        http.verify();
    });

    function expectQuery(
        query: QueryCase,
        authenticationContext: 'PLATFORM' | 'TENANT'
    ): void {

        const next = vi.fn();

        const error = vi.fn();

        query.execute().subscribe({ next, error });

        const request = http.expectOne(req =>

            req.url === query.url
            && req.method === 'GET'
        );

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe(authenticationContext);

        if (query.paginated) {

            expect(
                request.request.params.get('page')
            ).toBe('0');

            expect(
                request.request.params.get('size')
            ).toBe('20');

        } else {

            expect(
                request.request.params.keys()
            ).toEqual([]);
        }

        request.flush(query.response);

        expect(next).toHaveBeenCalledTimes(1);

        expect(next).toHaveBeenCalledWith(
            query.response
        );

        expect(error).not.toHaveBeenCalled();
    }

    function expectInvalidResponse(
        query: QueryCase
    ): void {

        const next = vi.fn();

        const error = vi.fn();

        query.execute().subscribe({ next, error });

        http.expectOne(req =>

            req.url === query.url
            && req.method === 'GET'

        ).flush(query.invalidResponse);

        expect(next).not.toHaveBeenCalled();

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            error.mock.calls[0][0]
        ).toBeInstanceOf(TypeError);
    }

    function expectInvalidRequest(
        operation: Observable<unknown>
    ): void {

        const next = vi.fn();

        const error = vi.fn();

        operation.subscribe({ next, error });

        http.expectNone(() => true);

        expect(next).not.toHaveBeenCalled();

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            error.mock.calls[0][0]
        ).toBeInstanceOf(TypeError);
    }

    // =====================================================
    // CONSULTAS GLOBAIS
    // =====================================================

    function platformQueries(
        context: PlatformAccessContext
    ): QueryCase[] {

        return [

            {
                name: 'findPlatformUsers',

                url: `${platformBase}/users`,

                paginated: true,

                execute: () =>
                    service.findPlatformUsers(context),

                response: pageResponse,

                invalidResponse: {
                    ...pageResponse,
                    totalPages: 99
                }
            },

            {
                name: 'findPlatformRoles',

                url: `${platformBase}/roles`,

                execute: () =>
                    service.findPlatformRoles(context),

                response: [platformRole],

                invalidResponse: [tenantRole]
            },

            {
                name: 'findPlatformPermissions',

                url: `${platformBase}/permissions`,

                execute: () =>
                    service.findPlatformPermissions(context),

                response: [platformPermission],

                invalidResponse: [tenantPermission]
            },

            {
                name: 'findPlatformRolePermissions',

                url:
                    `${platformBase}/roles/${roleId}/permissions`,

                execute: () =>
                    service.findPlatformRolePermissions(
                        context,
                        roleId
                    ),

                response: platformRolePermissions,

                invalidResponse: {
                    ...platformRolePermissions,
                    roleId: otherResourceId
                }
            }
        ];
    }

    const platformQueryNames = [

        'findPlatformUsers',

        'findPlatformRoles',

        'findPlatformPermissions',

        'findPlatformRolePermissions'
    ];

    platformQueryNames.forEach((name, index) => {

        it(`should execute ${name} with PLATFORM context`, () => {

            expectQuery(

                platformQueries(platformContext)[index],

                'PLATFORM'
            );
        });

        it(`should reject invalid response from ${name}`, () => {

            expectInvalidResponse(

                platformQueries(platformContext)[index]
            );
        });

        it(`should reject invalid context for ${name}`, () => {

            const invalidContext = {

                authenticationContext: 'TENANT'

            } as unknown as PlatformAccessContext;

            expectInvalidRequest(

                platformQueries(invalidContext)[index]
                    .execute()
            );
        });
    });

    // =====================================================
    // CONSULTAS DOS ESTABELECIMENTOS
    // =====================================================

    function tenantQueries(
        context: TenantAccessContext
    ): QueryCase[] {

        return [

            {
                name: 'findTenantUsers',

                url: `${tenantBase}/users`,

                paginated: true,

                execute: () =>
                    service.findTenantUsers(context),

                response: pageResponse,

                invalidResponse: {
                    ...pageResponse,
                    size: 50
                }
            },

            {
                name: 'findTenantRoles',

                url: `${tenantBase}/roles`,

                execute: () =>
                    service.findTenantRoles(context),

                response: [tenantRole],

                invalidResponse: [{
                    ...tenantRole,
                    tenantId: otherTenantId
                }]
            },

            {
                name: 'findTenantPermissions',

                url: `${tenantBase}/permissions`,

                execute: () =>
                    service.findTenantPermissions(context),

                response: [tenantPermission],

                invalidResponse: [platformPermission]
            },

            {
                name: 'findTenantRolePermissions',

                url:
                    `${tenantBase}/roles/${roleId}/permissions`,

                execute: () =>
                    service.findTenantRolePermissions(
                        context,
                        roleId
                    ),

                response: tenantRolePermissions,

                invalidResponse: {
                    ...tenantRolePermissions,
                    tenantId: otherTenantId
                }
            },

            {
                name: 'findTenantUserRoles',

                url:
                    `${tenantBase}/users/${userId}/roles`,

                execute: () =>
                    service.findTenantUserRoles(
                        context,
                        userId
                    ),

                response: userRoles,

                invalidResponse: {
                    ...userRoles,
                    userId: otherResourceId
                }
            },

            {
                name: 'findTenantUserPermissions',

                url:
                    `${tenantBase}/users/${userId}/permissions`,

                execute: () =>
                    service.findTenantUserPermissions(
                        context,
                        userId
                    ),

                response: userPermissions,

                invalidResponse: {
                    ...userPermissions,
                    tenantId: otherTenantId
                }
            }
        ];
    }

    const tenantQueryNames = [

        'findTenantUsers',

        'findTenantRoles',

        'findTenantPermissions',

        'findTenantRolePermissions',

        'findTenantUserRoles',

        'findTenantUserPermissions'
    ];

    tenantQueryNames.forEach((name, index) => {

        for (const context of [

            tenantContext,

            platformTenantContext

        ]) {

            it(`should execute ${name} with ${context.authenticationContext}`, () => {

                expectQuery(

                    tenantQueries(context)[index],

                    context.authenticationContext
                );
            });
        }

        it(`should reject invalid response from ${name}`, () => {

            expectInvalidResponse(

                tenantQueries(tenantContext)[index]
            );
        });

        it(`should reject invalid tenant for ${name}`, () => {

            const invalidContext: TenantAccessContext = {

                authenticationContext: 'TENANT',

                tenantId: 'invalid'
            };

            expectInvalidRequest(

                tenantQueries(invalidContext)[index]
                    .execute()
            );
        });

        it(`should reject CUSTOMER for ${name}`, () => {

            const invalidContext = {

                authenticationContext: 'CUSTOMER',

                tenantId

            } as unknown as TenantAccessContext;

            expectInvalidRequest(

                tenantQueries(invalidContext)[index]
                    .execute()
            );
        });
    });

    // =====================================================
    // PAGINAÇÃO
    // =====================================================

    it('should send custom platform pagination', () => {

        const next = vi.fn();

        service.findPlatformUsers(

            platformContext,

            { page: 2, size: 50 }

        ).subscribe({ next });

        const request = http.expectOne(req =>

            req.url === `${platformBase}/users`
        );

        expect(
            request.request.params.get('page')
        ).toBe('2');

        expect(
            request.request.params.get('size')
        ).toBe('50');

        const response = {

            content: [],

            page: 2,

            size: 50,

            totalElements: 100,

            totalPages: 2
        };

        request.flush(response);

        expect(next).toHaveBeenCalledWith(response);
    });

    it('should send custom tenant pagination', () => {

        const next = vi.fn();

        service.findTenantUsers(

            tenantContext,

            { page: 1, size: 10 }

        ).subscribe({ next });

        const request = http.expectOne(req =>

            req.url === `${tenantBase}/users`
        );

        expect(
            request.request.params.get('page')
        ).toBe('1');

        expect(
            request.request.params.get('size')
        ).toBe('10');

        const response = {

            content: [user],

            page: 1,

            size: 10,

            totalElements: 11,

            totalPages: 2
        };

        request.flush(response);

        expect(next).toHaveBeenCalledWith(response);
    });

    for (const pagination of [

        { page: -1, size: 20 },

        { page: 0, size: 0 },

        { page: 0, size: 101 },

        { page: 1.5, size: 20 },

        { page: 2_147_483_648, size: 20 }

    ]) {

        it(`should reject platform pagination ${JSON.stringify(pagination)}`, () => {

            expectInvalidRequest(

                service.findPlatformUsers(
                    platformContext,
                    pagination
                )
            );
        });

        it(`should reject tenant pagination ${JSON.stringify(pagination)}`, () => {

            expectInvalidRequest(

                service.findTenantUsers(
                    tenantContext,
                    pagination
                )
            );
        });
    }

    // =====================================================
    // IDENTIFICADORES
    // =====================================================

    it('should normalize tenant and role identifiers', () => {

        const next = vi.fn();

        service.findTenantRolePermissions(

            {
                ...tenantContext,
                tenantId: tenantId.toUpperCase()
            },

            roleId.toUpperCase()

        ).subscribe({ next });

        http.expectOne(

            `${tenantBase}/roles/${roleId}/permissions`

        ).flush(tenantRolePermissions);

        expect(next).toHaveBeenCalledWith(
            tenantRolePermissions
        );
    });

    it('should normalize user identifier', () => {

        const next = vi.fn();

        service.findTenantUserRoles(

            tenantContext,

            userId.toUpperCase()

        ).subscribe({ next });

        http.expectOne(

            `${tenantBase}/users/${userId}/roles`

        ).flush(userRoles);

        expect(next).toHaveBeenCalledWith(userRoles);
    });

    for (const invalidId of [

        'invalid',

        '',

        '00000000-0000-0000-0000-000000000000'

    ]) {

        it(`should reject platform role ID ${invalidId}`, () => {

            expectInvalidRequest(

                service.findPlatformRolePermissions(
                    platformContext,
                    invalidId
                )
            );
        });

        it(`should reject tenant role ID ${invalidId}`, () => {

            expectInvalidRequest(

                service.findTenantRolePermissions(
                    tenantContext,
                    invalidId
                )
            );
        });

        it(`should reject user roles ID ${invalidId}`, () => {

            expectInvalidRequest(

                service.findTenantUserRoles(
                    tenantContext,
                    invalidId
                )
            );
        });

        it(`should reject user permissions ID ${invalidId}`, () => {

            expectInvalidRequest(

                service.findTenantUserPermissions(
                    tenantContext,
                    invalidId
                )
            );
        });
    }

    // =====================================================
    // ERROS HTTP
    // =====================================================

    for (const status of [

        400,

        401,

        403,

        404,

        429,

        500,

        503

    ]) {

        it(`should propagate HTTP ${status} without retry`, () => {

            const next = vi.fn();

            const error = vi.fn();

            service.findTenantUserPermissions(

                tenantContext,

                userId

            ).subscribe({ next, error });

            const url =
                `${tenantBase}/users/${userId}/permissions`;

            http.expectOne(url).flush({

                detail: 'Erro de teste'

            }, {

                status,

                statusText: 'Test error'
            });

            http.expectNone(url);

            expect(next).not.toHaveBeenCalled();

            expect(error).toHaveBeenCalledTimes(1);

            const response = error.mock.calls[0][0];

            expect(response).toBeInstanceOf(
                HttpErrorResponse
            );

            expect(response.status).toBe(status);
        });
    }

    it('should propagate network failure', () => {

        const error = vi.fn();

        service.findPlatformRoles(

            platformContext

        ).subscribe({ error });

        const url = `${platformBase}/roles`;

        http.expectOne(url).error(

            new ProgressEvent('error')
        );

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            error.mock.calls[0][0].status
        ).toBe(0);

        http.expectNone(url);
    });
});
