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
    AccessManagementService
} from './access-management.service';

describe('AccessManagementService', () => {

    let service: AccessManagementService;

    let http: HttpTestingController;

    const base = `${environment.apiUrl}/access`;

    const tenantId =
        'abcdef12-1234-4321-abcd-abcdef123451';

    const userId =
        'abcdef12-1234-4321-abcd-abcdef123452';

    const roleId =
        'abcdef12-1234-4321-abcd-abcdef123453';

    const nilUuid =
        '00000000-0000-0000-0000-000000000000';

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

    const createRequest = {

        code: 'BOOKING_MANAGER',

        name: 'Gestor de agendamentos'
    };

    const permissionRequest = {

        permission: 'tenant.bookings.manage',

        enabled: true
    };

    const assignRequest = {

        roleId
    };

    const overrideRequest = {

        permission: 'tenant.bookings.manage',

        effect: 'DENY'

    } as const;

    interface MutationCase {

        readonly name: string;

        readonly method: string;

        readonly url: string;

        readonly body: object | null;

        readonly status: 201 | 204;

        readonly response: object | null;

        readonly execute: () => Observable<unknown>;
    }

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(
            AccessManagementService
        );

        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {

        http.verify();
    });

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

    function expectMutation(
        mutation: MutationCase,
        authenticationContext: 'PLATFORM' | 'TENANT'
    ): void {

        const next = vi.fn();

        const error = vi.fn();

        const complete = vi.fn();

        mutation.execute().subscribe({

            next,

            error,

            complete
        });

        const request = http.expectOne(
            mutation.url
        );

        expect(
            request.request.method
        ).toBe(mutation.method);

        expect(
            request.request.body
        ).toEqual(mutation.body);

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe(authenticationContext);

        request.flush(mutation.response, {

            status: mutation.status,

            statusText: mutation.status === 201

                ? 'Created'

                : 'No Content'
        });

        expect(next).toHaveBeenCalledTimes(1);

        expect(next).toHaveBeenCalledWith(

            mutation.status === 201

                ? mutation.response

                : undefined
        );

        expect(error).not.toHaveBeenCalled();

        expect(complete).toHaveBeenCalledTimes(1);
    }

    function expectInvalidResponse(
        mutation: MutationCase,
        status: number,
        body: object | null
    ): void {

        const next = vi.fn();

        const error = vi.fn();

        mutation.execute().subscribe({ next, error });

        http.expectOne(mutation.url).flush(body, {

            status,

            statusText: 'Test response'
        });

        expect(next).not.toHaveBeenCalled();

        expect(error).toHaveBeenCalledTimes(1);

        expect(
            error.mock.calls[0][0]
        ).toBeInstanceOf(TypeError);

        http.expectNone(mutation.url);
    }

    function tenantMutations(
        context: TenantAccessContext
    ): MutationCase[] {

        return [

            {
                name: 'createTenantRole',

                method: 'POST',

                url: `${tenantBase}/roles`,

                body: createRequest,

                status: 201,

                response: { id: roleId },

                execute: () =>
                    service.createTenantRole(
                        context,
                        createRequest
                    )
            },

            {
                name: 'changeTenantRolePermission',

                method: 'PUT',

                url:
                    `${tenantBase}/roles/${roleId}/permissions`,

                body: permissionRequest,

                status: 204,

                response: null,

                execute: () =>
                    service.changeTenantRolePermission(
                        context,
                        roleId,
                        permissionRequest
                    )
            },

            {
                name: 'assignTenantUserRole',

                method: 'POST',

                url:
                    `${tenantBase}/users/${userId}/roles`,

                body: assignRequest,

                status: 204,

                response: null,

                execute: () =>
                    service.assignTenantUserRole(
                        context,
                        userId,
                        assignRequest
                    )
            },

            {
                name: 'removeTenantUserRole',

                method: 'DELETE',

                url:
                    `${tenantBase}/users/${userId}/roles/${roleId}`,

                body: null,

                status: 204,

                response: null,

                execute: () =>
                    service.removeTenantUserRole(
                        context,
                        userId,
                        roleId
                    )
            },

            {
                name: 'setTenantUserPermissionOverride',

                method: 'PUT',

                url:
                    `${tenantBase}/users/${userId}/permissions`,

                body: overrideRequest,

                status: 204,

                response: null,

                execute: () =>
                    service.setTenantUserPermissionOverride(
                        context,
                        userId,
                        overrideRequest
                    )
            }
        ];
    }

    function platformMutation(
        context: PlatformAccessContext
    ): MutationCase {

        return {

            name: 'assignPlatformUserRole',

            method: 'PUT',

            url:
                `${platformBase}/users/${userId}/role`,

            body: assignRequest,

            status: 204,

            response: null,

            execute: () =>
                service.assignPlatformUserRole(
                    context,
                    userId,
                    assignRequest
                )
        };
    }

    // =====================================================
    // OPERAÇÕES DOS ESTABELECIMENTOS
    // =====================================================

    const tenantMutationNames = [

        'createTenantRole',

        'changeTenantRolePermission',

        'assignTenantUserRole',

        'removeTenantUserRole',

        'setTenantUserPermissionOverride'
    ];

    tenantMutationNames.forEach((name, index) => {

        for (const context of [

            tenantContext,

            platformTenantContext

        ]) {

            it(`should execute ${name} with ${context.authenticationContext}`, () => {

                expectMutation(

                    tenantMutations(context)[index],

                    context.authenticationContext
                );
            });
        }

        it(`should reject invalid tenant for ${name}`, () => {

            const invalidContext: TenantAccessContext = {

                authenticationContext: 'TENANT',

                tenantId: nilUuid
            };

            expectInvalidRequest(

                tenantMutations(invalidContext)[index]
                    .execute()
            );
        });

        it(`should reject CUSTOMER for ${name}`, () => {

            const invalidContext = {

                authenticationContext: 'CUSTOMER',

                tenantId

            } as unknown as TenantAccessContext;

            expectInvalidRequest(

                tenantMutations(invalidContext)[index]
                    .execute()
            );
        });

        it(`should reject unexpected HTTP 200 from ${name}`, () => {

            expectInvalidResponse(

                tenantMutations(tenantContext)[index],

                200,

                {}
            );
        });
    });

    // =====================================================
    // OPERAÇÃO GLOBAL
    // =====================================================

    it('should assign a platform role', () => {

        expectMutation(

            platformMutation(platformContext),

            'PLATFORM'
        );
    });

    for (const authenticationContext of [

        'TENANT',

        'CUSTOMER'

    ]) {

        it(`should reject ${authenticationContext} for platform assignment`, () => {

            const invalidContext = {

                authenticationContext

            } as unknown as PlatformAccessContext;

            expectInvalidRequest(

                platformMutation(invalidContext)
                    .execute()
            );
        });
    }

    it('should reject unexpected platform assignment response', () => {

        expectInvalidResponse(

            platformMutation(platformContext),

            200,

            {}
        );
    });

    // =====================================================
    // CRIAÇÃO DE PAPÉIS
    // =====================================================

    it('should normalize role creation payload', () => {

        const next = vi.fn();

        const original = Object.freeze({

            code: ' booking_manager ',

            name: ' Gestor de agendamentos '
        });

        service.createTenantRole(

            tenantContext,

            original

        ).subscribe({ next });

        const request = http.expectOne(
            `${tenantBase}/roles`
        );

        expect(
            request.request.body
        ).toEqual(createRequest);

        expect(original.code).toBe(
            ' booking_manager '
        );

        request.flush({

            id: roleId

        }, {

            status: 201,

            statusText: 'Created'
        });

        expect(next).toHaveBeenCalledWith({

            id: roleId
        });
    });

    it('should normalize tenant identifier', () => {

        service.createTenantRole(

            {
                ...tenantContext,
                tenantId: tenantId.toUpperCase()
            },

            createRequest

        ).subscribe();

        http.expectOne(

            `${tenantBase}/roles`

        ).flush({

            id: roleId

        }, {

            status: 201,

            statusText: 'Created'
        });
    });

    for (const request of [

        { code: '', name: 'Gestor' },

        { code: 'ROLE', name: '' },

        { code: 'ROLE', name: '   ' },

        { code: 'INVALID-ROLE', name: 'Gestor' },

        { code: 'A'.repeat(81), name: 'Gestor' },

        { code: 'ROLE', name: 'A'.repeat(121) }

    ]) {

        it(`should reject role creation ${JSON.stringify(request)}`, () => {

            expectInvalidRequest(

                service.createTenantRole(
                    tenantContext,
                    request
                )
            );
        });
    }

    for (const body of [

        null,

        {},

        { id: 'invalid' },

        { id: nilUuid }

    ]) {

        it(`should reject invalid creation response ${JSON.stringify(body)}`, () => {

            expectInvalidResponse(

                tenantMutations(tenantContext)[0],

                201,

                body
            );
        });
    }

    it('should reject 204 for role creation', () => {

        expectInvalidResponse(

            tenantMutations(tenantContext)[0],

            204,

            null
        );
    });

    // =====================================================
    // ALTERAÇÃO DE PERMISSÕES
    // =====================================================

    it('should send enabled=false without losing the value', () => {

        service.changeTenantRolePermission(

            tenantContext,

            roleId,

            {
                ...permissionRequest,
                enabled: false
            }

        ).subscribe();

        const request = http.expectOne(

            `${tenantBase}/roles/${roleId}/permissions`
        );

        expect(
            request.request.body
        ).toEqual({

            permission: permissionRequest.permission,

            enabled: false
        });

        request.flush(null, {

            status: 204,

            statusText: 'No Content'
        });
    });

    it('should reject platform permission in tenant role', () => {

        expectInvalidRequest(

            service.changeTenantRolePermission(

                tenantContext,

                roleId,

                {
                    permission: 'platform.users.manage',
                    enabled: true
                }
            )
        );
    });

    it('should reject invalid permission code', () => {

        expectInvalidRequest(

            service.changeTenantRolePermission(

                tenantContext,

                roleId,

                {
                    permission: 'invalid',
                    enabled: true
                }
            )
        );
    });

    // =====================================================
    // ATRIBUIÇÃO E REMOÇÃO
    // =====================================================

    it('should normalize assigned user and role IDs', () => {

        service.assignTenantUserRole(

            tenantContext,

            userId.toUpperCase(),

            {
                roleId: roleId.toUpperCase()
            }

        ).subscribe();

        const request = http.expectOne(

            `${tenantBase}/users/${userId}/roles`
        );

        expect(
            request.request.body
        ).toEqual({ roleId });

        request.flush(null, {

            status: 204,

            statusText: 'No Content'
        });
    });

    it('should normalize removed user and role IDs', () => {

        service.removeTenantUserRole(

            tenantContext,

            userId.toUpperCase(),

            roleId.toUpperCase()

        ).subscribe();

        const request = http.expectOne(

            `${tenantBase}/users/${userId}/roles/${roleId}`
        );

        expect(request.request.method).toBe('DELETE');

        expect(request.request.body).toBeNull();

        request.flush(null, {

            status: 204,

            statusText: 'No Content'
        });
    });

    it('should normalize global assignment identifiers', () => {

        service.assignPlatformUserRole(

            platformContext,

            userId.toUpperCase(),

            {
                roleId: roleId.toUpperCase()
            }

        ).subscribe();

        const request = http.expectOne(

            `${platformBase}/users/${userId}/role`
        );

        expect(
            request.request.body
        ).toEqual({ roleId });

        request.flush(null, {

            status: 204,

            statusText: 'No Content'
        });
    });

    for (const invalidId of [

        '',

        'invalid',

        nilUuid

    ]) {

        it(`should reject invalid role permission ID ${invalidId}`, () => {

            expectInvalidRequest(

                service.changeTenantRolePermission(

                    tenantContext,

                    invalidId,

                    permissionRequest
                )
            );
        });

        it(`should reject invalid assignment user ${invalidId}`, () => {

            expectInvalidRequest(

                service.assignTenantUserRole(

                    tenantContext,

                    invalidId,

                    assignRequest
                )
            );
        });

        it(`should reject invalid assigned role ${invalidId}`, () => {

            expectInvalidRequest(

                service.assignTenantUserRole(

                    tenantContext,

                    userId,

                    { roleId: invalidId }
                )
            );
        });

        it(`should reject invalid removal user ${invalidId}`, () => {

            expectInvalidRequest(

                service.removeTenantUserRole(

                    tenantContext,

                    invalidId,

                    roleId
                )
            );
        });

        it(`should reject invalid removed role ${invalidId}`, () => {

            expectInvalidRequest(

                service.removeTenantUserRole(

                    tenantContext,

                    userId,

                    invalidId
                )
            );
        });

        it(`should reject invalid override user ${invalidId}`, () => {

            expectInvalidRequest(

                service.setTenantUserPermissionOverride(

                    tenantContext,

                    invalidId,

                    overrideRequest
                )
            );
        });

        it(`should reject invalid global user ${invalidId}`, () => {

            expectInvalidRequest(

                service.assignPlatformUserRole(

                    platformContext,

                    invalidId,

                    assignRequest
                )
            );
        });

        it(`should reject invalid global role ${invalidId}`, () => {

            expectInvalidRequest(

                service.assignPlatformUserRole(

                    platformContext,

                    userId,

                    { roleId: invalidId }
                )
            );
        });
    }

    // =====================================================
    // OVERRIDES
    // =====================================================

    for (const effect of [

        'ALLOW',

        'DENY'

    ] as const) {

        it(`should send override effect ${effect}`, () => {

            const body = {

                permission: 'tenant.bookings.manage',

                effect
            };

            service.setTenantUserPermissionOverride(

                tenantContext,

                userId,

                body

            ).subscribe();

            const request = http.expectOne(

                `${tenantBase}/users/${userId}/permissions`
            );

            expect(
                request.request.body
            ).toEqual(body);

            request.flush(null, {

                status: 204,

                statusText: 'No Content'
            });
        });
    }

    it('should reject platform permission override', () => {

        expectInvalidRequest(

            service.setTenantUserPermissionOverride(

                tenantContext,

                userId,

                {
                    permission: 'platform.users.manage',
                    effect: 'ALLOW'
                }
            )
        );
    });

    // =====================================================
    // CONTRATO HTTP 204
    // =====================================================

    for (const index of [1, 2, 3, 4]) {

        it(`should reject unexpected HTTP 201 for mutation ${index}`, () => {

            expectInvalidResponse(

                tenantMutations(tenantContext)[index],

                201,

                { id: roleId }
            );
        });

        it(`should reject unexpected body in 204 for mutation ${index}`, () => {

            expectInvalidResponse(

                tenantMutations(tenantContext)[index],

                204,

                { unexpected: true }
            );
        });
    }

    it('should reject body in global assignment 204', () => {

        expectInvalidResponse(

            platformMutation(platformContext),

            204,

            { unexpected: true }
        );
    });

    // =====================================================
    // ERROS HTTP E AUSÊNCIA DE RETRY AUTOMÁTICO
    // =====================================================

    for (const status of [

        400,

        401,

        403,

        404,

        408,

        409,

        429,

        500,

        503

    ]) {

        it(`should propagate HTTP ${status} without repeating mutation`, () => {

            const next = vi.fn();

            const error = vi.fn();

            service.createTenantRole(

                tenantContext,

                createRequest

            ).subscribe({ next, error });

            const url = `${tenantBase}/roles`;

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

    it('should not repeat mutation after network failure', () => {

        const error = vi.fn();

        service.createTenantRole(

            tenantContext,

            createRequest

        ).subscribe({ error });

        const url = `${tenantBase}/roles`;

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
