import {
    TestBed
} from '@angular/core/testing';

import {
    ActivatedRouteSnapshot,
    Data,
    provideRouter,
    Router,
    RouterStateSnapshot,
    UrlTree
} from '@angular/router';

import {
    EMPTY,
    firstValueFrom,
    Observable,
    of,
    Subject,
    throwError
} from 'rxjs';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    AuthService
} from '../services/auth';

import {
    AuthenticatedUser
} from '../models/auth';

import {
    TenantPermissionService
} from '../services/tenant-permission.service';

import {
    TenantEffectivePermissions
} from '../models/tenant-effective-permissions.model';

import {
    TENANT_PERMISSIONS
} from '../constants/tenant-permissions.constants';

import {
    tenantPermissionData
} from '../policies/tenant-route-permission.policy';

import {
    tenantPermissionGuard
} from './tenant-permission.guard';

describe('TenantPermissionGuard', () => {

    const USER_ID =
        '11111111-1111-4111-8111-111111111111';

    const TENANT_ID =
        '22222222-2222-4222-8222-222222222222';

    const OTHER_ID =
        '33333333-3333-4333-8333-333333333333';

    const READ =
        TENANT_PERMISSIONS.SERVICES_READ;

    const MANAGE =
        TENANT_PERMISSIONS.SERVICES_MANAGE;

    let authenticated: boolean;

    let busy: boolean;

    let roleAllowed: boolean;

    let generation: number;

    let ready: boolean;

    let currentUser: AuthenticatedUser | null;

    let granted: readonly string[];

    const restoreSession = vi.fn(
        (): Observable<boolean> =>
            of(authenticated)
    );

    const refresh = vi.fn(
        (): Observable<TenantEffectivePermissions> =>
            of(response())
    );

    function user(): AuthenticatedUser {

        return {

            userId: USER_ID,

            tenantId: TENANT_ID,

            fullName: 'SpaFlow Test',

            email: 'test@example.invalid',

            role: 'TENANT_OWNER',

            context: 'TENANT'
        };
    }

    function response():
        TenantEffectivePermissions {

        return {

            userId: USER_ID,

            tenantId: TENANT_ID,

            permissions: granted
        };
    }

    beforeEach(() => {

        authenticated = true;

        busy = false;

        roleAllowed = true;

        generation = 1;

        ready = true;

        currentUser = user();

        granted = [READ];

        restoreSession.mockReset();

        restoreSession.mockImplementation(
            () => of(authenticated)
        );

        refresh.mockReset();

        refresh.mockImplementation(
            () => of(response())
        );

        TestBed.configureTestingModule({

            providers: [

                provideRouter([]),

                {
                    provide: AuthService,

                    useValue: {

                        restoreSession,

                        isAuthenticated:
                            () => authenticated,

                        busy:
                            () => busy,

                        hasRole:
                            () => roleAllowed,

                        user:
                            () => currentUser,

                        generation:
                            () => generation
                    }
                },

                {
                    provide: TenantPermissionService,

                    useValue: {

                        refresh,

                        ready:
                            () => ready,

                        hasAllPermissions:
                            (required: readonly string[]) =>
                                required.every(
                                    permission =>
                                        granted.includes(
                                            permission
                                        )
                                ),

                        hasAnyPermission:
                            (required: readonly string[]) =>
                                required.some(
                                    permission =>
                                        granted.includes(
                                            permission
                                        )
                                )
                    }
                }
            ]
        });
    });

    function route(
        data: Data = tenantPermissionData(
            'ALL',
            READ
        ),
        context: string = 'TENANT'
    ): ActivatedRouteSnapshot {

        const snapshot = {

            routeConfig: {

                path: 'categories',

                data
            },

            data: {

                ...data,

                context
            },

            parent: null

        } as unknown as ActivatedRouteSnapshot;

        Object.defineProperty(
            snapshot,
            'pathFromRoot',
            {
                get: () => [snapshot]
            }
        );

        return snapshot;
    }

    function execute(
        snapshot: ActivatedRouteSnapshot = route(),
        url: string = '/admin/catalog/categories'
    ): Promise<boolean | UrlTree> {

        const result =
            TestBed.runInInjectionContext(
                () => tenantPermissionGuard(

                    snapshot,

                    {
                        url
                    } as RouterStateSnapshot
                )
            );

        return firstValueFrom(
            result as Observable<boolean | UrlTree>
        );
    }

    function serialize(
        result: boolean | UrlTree
    ): string {

        expect(result).toBeInstanceOf(UrlTree);

        return TestBed.inject(Router)
            .serializeUrl(result as UrlTree);
    }

    it('should allow an authorized tenant user', async () => {

        expect(
            await execute()
        ).toBe(true);

        expect(
            restoreSession
        ).toHaveBeenCalledWith('TENANT');

        expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('should deny a user without permission', async () => {

        granted = [];

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should not grant implicit owner permissions', async () => {

        currentUser = {

            ...user(),

            role: 'TENANT_OWNER'
        };

        granted = [];

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should allow authorized staff', async () => {

        currentUser = {

            ...user(),

            role: 'TENANT_STAFF'
        };

        expect(
            await execute()
        ).toBe(true);
    });

    it('should require all configured permissions', async () => {

        expect(
            serialize(
                await execute(
                    route(
                        tenantPermissionData(
                            'ALL',
                            READ,
                            MANAGE
                        )
                    )
                )
            )
        ).toBe('/403');
    });

    it('should allow complete ALL permissions', async () => {

        granted = [READ, MANAGE];

        expect(
            await execute(
                route(
                    tenantPermissionData(
                        'ALL',
                        READ,
                        MANAGE
                    )
                )
            )
        ).toBe(true);
    });

    it('should allow a matching ANY permission', async () => {

        expect(
            await execute(
                route(
                    tenantPermissionData(
                        'ANY',
                        READ,
                        MANAGE
                    )
                )
            )
        ).toBe(true);
    });

    it('should deny an unmatched ANY requirement', async () => {

        granted = [];

        expect(
            serialize(
                await execute(
                    route(
                        tenantPermissionData(
                            'ANY',
                            READ,
                            MANAGE
                        )
                    )
                )
            )
        ).toBe('/403');
    });

    it('should redirect anonymous users to login', async () => {

        authenticated = false;

        const destination =
            '/admin/catalog/categories?page=2';

        const result =
            await execute(route(), destination);

        expect(
            serialize(result)
        ).toBe(
            '/admin/login?returnUrl='
            + encodeURIComponent(destination)
        );

        expect(refresh).not.toHaveBeenCalled();
    });

    it('should reject missing route metadata', async () => {

        expect(
            serialize(
                await execute(route({}))
            )
        ).toBe('/403');

        expect(refresh).not.toHaveBeenCalled();
    });

    it.each([
        'PLATFORM',
        'CUSTOMER'
    ])(
        'should reject %s route context',
        async context => {

            expect(
                serialize(
                    await execute(
                        route(
                            tenantPermissionData(
                                'ALL',
                                READ
                            ),
                            context
                        )
                    )
                )
            ).toBe('/403');

            expect(
                restoreSession
            ).not.toHaveBeenCalled();

            expect(refresh).not.toHaveBeenCalled();
        }
    );

    it('should reject a missing administrative role', async () => {

        roleAllowed = false;

        expect(
            serialize(await execute())
        ).toBe('/403');

        expect(refresh).not.toHaveBeenCalled();
    });

    it('should reject a busy authentication session', async () => {

        busy = true;

        expect(
            serialize(await execute())
        ).toBe('/403');

        expect(refresh).not.toHaveBeenCalled();
    });

    it('should reject a missing user', async () => {

        currentUser = null;

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should reject an invalid tenant identity', async () => {

        currentUser = {

            ...user(),

            tenantId: 'invalid'
        };

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should reject an invalid user identity', async () => {

        currentUser = {

            ...user(),

            userId: 'invalid'
        };

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should reject an invalid session generation', async () => {

        generation = -1;

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should reject a mismatched response user', async () => {

        refresh.mockReturnValueOnce(
            of({

                ...response(),

                userId: OTHER_ID
            })
        );

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should reject a mismatched response tenant', async () => {

        refresh.mockReturnValueOnce(
            of({

                ...response(),

                tenantId: OTHER_ID
            })
        );

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should deny permissions that are not ready', async () => {

        ready = false;

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should deny permission endpoint failures', async () => {

        refresh.mockReturnValueOnce(
            throwError(
                () => new Error('Backend unavailable')
            )
        );

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should deny empty permission responses', async () => {

        refresh.mockReturnValueOnce(EMPTY);

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should deny empty session restoration', async () => {

        restoreSession.mockReturnValueOnce(EMPTY);

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should deny session restoration errors', async () => {

        restoreSession.mockReturnValueOnce(
            throwError(
                () => new Error('Restore failed')
            )
        );

        expect(
            serialize(await execute())
        ).toBe('/403');
    });

    it('should reject a changed session generation', async () => {

        const pending =
            new Subject<TenantEffectivePermissions>();

        refresh.mockReturnValueOnce(pending);

        const result = execute();

        generation++;

        pending.next(response());

        pending.complete();

        expect(
            serialize(await result)
        ).toBe('/403');
    });

    it('should reject a changed tenant', async () => {

        const pending =
            new Subject<TenantEffectivePermissions>();

        refresh.mockReturnValueOnce(pending);

        const result = execute();

        currentUser = {

            ...user(),

            tenantId: OTHER_ID
        };

        pending.next(response());

        pending.complete();

        expect(
            serialize(await result)
        ).toBe('/403');
    });

    it('should reject a changed user', async () => {

        const pending =
            new Subject<TenantEffectivePermissions>();

        refresh.mockReturnValueOnce(pending);

        const result = execute();

        currentUser = {

            ...user(),

            userId: OTHER_ID
        };

        pending.next(response());

        pending.complete();

        expect(
            serialize(await result)
        ).toBe('/403');
    });

    it('should reject logout during permission loading', async () => {

        const pending =
            new Subject<TenantEffectivePermissions>();

        refresh.mockReturnValueOnce(pending);

        const result = execute();

        authenticated = false;

        currentUser = null;

        generation++;

        pending.next(response());

        pending.complete();

        expect(
            serialize(await result)
        ).toBe('/403');
    });

    it('should reject a busy session during loading', async () => {

        const pending =
            new Subject<TenantEffectivePermissions>();

        refresh.mockReturnValueOnce(pending);

        const result = execute();

        busy = true;

        pending.next(response());

        pending.complete();

        expect(
            serialize(await result)
        ).toBe('/403');
    });

    it('should reject a revoked role during loading', async () => {

        const pending =
            new Subject<TenantEffectivePermissions>();

        refresh.mockReturnValueOnce(pending);

        const result = execute();

        roleAllowed = false;

        pending.next(response());

        pending.complete();

        expect(
            serialize(await result)
        ).toBe('/403');
    });

    it('should reject a revoked permission during loading', async () => {

        const pending =
            new Subject<TenantEffectivePermissions>();

        refresh.mockReturnValueOnce(pending);

        const result = execute();

        granted = [];

        pending.next(response());

        pending.complete();

        expect(
            serialize(await result)
        ).toBe('/403');
    });
});
