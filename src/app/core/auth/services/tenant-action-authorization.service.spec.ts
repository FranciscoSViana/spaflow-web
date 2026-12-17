import {
    signal
} from '@angular/core';

import {
    TestBed
} from '@angular/core/testing';

import {
    AuthService
} from './auth';

import {
    TenantPermissionService
} from './tenant-permission.service';

import {
    TenantActionAuthorizationService
} from './tenant-action-authorization.service';

import {
    TENANT_PERMISSIONS,
    TenantPermissionCode
} from '../constants/tenant-permissions.constants';

describe('TenantActionAuthorizationService', () => {

    const READ =
        TENANT_PERMISSIONS.SERVICES_READ;

    const MANAGE =
        TENANT_PERMISSIONS.SERVICES_MANAGE;

    const USER_ID =
        '11111111-1111-4111-8111-111111111111';

    const TENANT_ID =
        '22222222-2222-4222-8222-222222222222';

    const OTHER_ID =
        '33333333-3333-4333-8333-333333333333';

    const initialUser = {

        userId: USER_ID,
        tenantId: TENANT_ID,
        context: 'TENANT',
        role: 'TENANT_OWNER'
    };

    const authenticated = signal(true);

    const busy = signal(false);

    const generation = signal(1);

    const user = signal<
        typeof initialUser | null
    >(initialUser);

    const permissionReady = signal(true);

    const grantedPermissions =
        signal<readonly string[]>([
            READ,
            MANAGE
        ]);

    const auth = {

        isAuthenticated: vi.fn(
            (_context: string) => authenticated()
        ),

        busy: vi.fn(
            (_context: string) => busy()
        ),

        user: vi.fn(
            (_context: string) => user()
        ),

        generation: vi.fn(
            (_context: string) => generation()
        )
    };

    const permissions = {

        ready: vi.fn(
            () => permissionReady()
        ),

        hasAllPermissions: vi.fn(
            (required: readonly string[]) =>

                required.every(
                    permission =>
                        grantedPermissions()
                            .includes(permission)
                )
        )
    };

    function createService():
        TenantActionAuthorizationService {

        return TestBed.inject(
            TenantActionAuthorizationService
        );
    }

    beforeEach(() => {

        vi.clearAllMocks();

        authenticated.set(true);
        busy.set(false);
        generation.set(1);

        user.set({
            ...initialUser
        });

        permissionReady.set(true);

        grantedPermissions.set([
            READ,
            MANAGE
        ]);

        TestBed.configureTestingModule({

            providers: [

                TenantActionAuthorizationService,

                {
                    provide: AuthService,
                    useValue: auth
                },

                {
                    provide: TenantPermissionService,
                    useValue: permissions
                }
            ]
        });
    });

    it('should create the service', () => {

        expect(createService()).toBeTruthy();
    });

    it('should recognize the initial session', () => {

        expect(
            createService().sessionValid()
        ).toBe(true);
    });

    it('should authorize reading', () => {

        expect(
            createService().canRead(READ)
        ).toBe(true);
    });

    it('should authorize management', () => {

        expect(
            createService().canManage(
                READ,
                MANAGE
            )
        ).toBe(true);
    });

    it('should authorize all required permissions', () => {

        expect(
            createService().canExecute([
                READ,
                MANAGE
            ])
        ).toBe(true);
    });

    it('should deny management with read permission only', () => {

        grantedPermissions.set([READ]);

        expect(
            createService().canManage(
                READ,
                MANAGE
            )
        ).toBe(false);
    });

    it('should deny management without read permission', () => {

        grantedPermissions.set([MANAGE]);

        expect(
            createService().canManage(
                READ,
                MANAGE
            )
        ).toBe(false);
    });

    it('should not grant implicit owner permissions', () => {

        grantedPermissions.set([]);

        expect(
            createService().canManage(
                READ,
                MANAGE
            )
        ).toBe(false);
    });

    it('should deny reading without permission', () => {

        grantedPermissions.set([]);

        expect(
            createService().canRead(READ)
        ).toBe(false);
    });

    it('should deny actions while permissions are unavailable', () => {

        permissionReady.set(false);

        expect(
            createService().canRead(READ)
        ).toBe(false);
    });

    it('should deny actions while authentication is busy', () => {

        busy.set(true);

        expect(
            createService().canManage(
                READ,
                MANAGE
            )
        ).toBe(false);
    });

    it('should deny unauthenticated sessions', () => {

        authenticated.set(false);

        const service = createService();

        expect(service.sessionValid()).toBe(false);

        expect(service.canRead(READ)).toBe(false);
    });

    it('should deny sessions without a user', () => {

        user.set(null);

        expect(
            createService().sessionValid()
        ).toBe(false);
    });

    it('should deny non-tenant contexts', () => {

        user.set({

            ...initialUser,
            context: 'PLATFORM'
        });

        expect(
            createService().sessionValid()
        ).toBe(false);
    });

    it('should reject invalid user identifiers', () => {

        user.set({

            ...initialUser,
            userId: 'invalid'
        });

        expect(
            createService().sessionValid()
        ).toBe(false);
    });

    it('should reject invalid tenant identifiers', () => {

        user.set({

            ...initialUser,
            tenantId: 'invalid'
        });

        expect(
            createService().sessionValid()
        ).toBe(false);
    });

    it.each([
        -1,
        1.5,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.MAX_SAFE_INTEGER + 1
    ])(
        'should reject invalid generation %s',
        invalidGeneration => {

            generation.set(invalidGeneration);

            expect(
                createService().sessionValid()
            ).toBe(false);
        }
    );

    it('should invalidate actions after logout', () => {

        const service = createService();

        expect(service.canRead(READ)).toBe(true);

        authenticated.set(false);

        expect(service.canRead(READ)).toBe(false);
    });

    it('should invalidate actions after generation changes', () => {

        const service = createService();

        generation.set(2);

        expect(service.sessionValid()).toBe(false);

        expect(service.canRead(READ)).toBe(false);
    });

    it('should invalidate actions after tenant changes', () => {

        const service = createService();

        user.set({

            ...initialUser,
            tenantId: OTHER_ID
        });

        expect(service.sessionValid()).toBe(false);

        expect(service.canRead(READ)).toBe(false);
    });

    it('should invalidate actions after user changes', () => {

        const service = createService();

        user.set({

            ...initialUser,
            userId: OTHER_ID
        });

        expect(service.sessionValid()).toBe(false);
    });

    it('should invalidate actions after context changes', () => {

        const service = createService();

        user.set({

            ...initialUser,
            context: 'CUSTOMER'
        });

        expect(service.canRead(READ)).toBe(false);
    });

    it('should preserve actions for the same session identity', () => {

        const service = createService();

        user.set({
            ...initialUser
        });

        expect(service.sessionValid()).toBe(true);

        expect(service.canRead(READ)).toBe(true);
    });

    it('should reject empty permission requirements', () => {

        expect(
            createService().canExecute([])
        ).toBe(false);
    });

    it('should reject duplicated permissions', () => {

        expect(
            createService().canExecute([
                READ,
                READ
            ])
        ).toBe(false);
    });

    it('should reject unknown permissions', () => {

        const invalidPermission =
            'tenant.unknown.manage' as unknown as TenantPermissionCode;

        expect(
            createService().canExecute([
                invalidPermission
            ])
        ).toBe(false);
    });

    it('should reject sparse permission arrays', () => {

        const sparse =
            new Array<TenantPermissionCode>(2);

        sparse[0] = READ;

        expect(
            createService().canExecute(sparse)
        ).toBe(false);
    });

    it('should reject null permission requirements', () => {

        expect(
            createService().canExecute(
                null as unknown as
                readonly TenantPermissionCode[]
            )
        ).toBe(false);
    });

    it('should react to permission revocation', () => {

        const service = createService();

        expect(
            service.canManage(READ, MANAGE)
        ).toBe(true);

        grantedPermissions.set([READ]);

        expect(
            service.canManage(READ, MANAGE)
        ).toBe(false);

        expect(service.canRead(READ)).toBe(true);
    });

    it('should react to newly granted permissions', () => {

        grantedPermissions.set([READ]);

        const service = createService();

        expect(
            service.canManage(READ, MANAGE)
        ).toBe(false);

        grantedPermissions.set([
            READ,
            MANAGE
        ]);

        expect(
            service.canManage(READ, MANAGE)
        ).toBe(true);
    });

    it('should deny actions when permission readiness is lost', () => {

        const service = createService();

        expect(service.canRead(READ)).toBe(true);

        permissionReady.set(false);

        expect(service.canRead(READ)).toBe(false);
    });

    it('should deny actions during authentication transitions', () => {

        const service = createService();

        busy.set(true);

        expect(service.canRead(READ)).toBe(false);

        busy.set(false);

        expect(service.canRead(READ)).toBe(true);
    });

    it('should not reactivate an instance after a new login', () => {

        const service = createService();

        authenticated.set(false);

        expect(service.canRead(READ)).toBe(false);

        generation.set(2);
        authenticated.set(true);

        expect(service.canRead(READ)).toBe(false);
    });

    it('should not activate an instance created without a session', () => {

        authenticated.set(false);

        const service = createService();

        authenticated.set(true);

        expect(service.sessionValid()).toBe(false);

        expect(service.canRead(READ)).toBe(false);
    });

    it('should not evaluate permissions for invalid sessions', () => {

        authenticated.set(false);

        const service = createService();

        expect(service.canRead(READ)).toBe(false);

        expect(
            permissions.hasAllPermissions
        ).not.toHaveBeenCalled();
    });

    it('should use the tenant authentication context', () => {

        createService().canRead(READ);

        expect(
            auth.isAuthenticated
        ).toHaveBeenCalledWith('TENANT');

        expect(
            auth.user
        ).toHaveBeenCalledWith('TENANT');

        expect(
            auth.generation
        ).toHaveBeenCalledWith('TENANT');

        expect(
            auth.busy
        ).toHaveBeenCalledWith('TENANT');
    });
});
