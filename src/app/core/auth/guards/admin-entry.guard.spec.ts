import {
    TestBed
} from '@angular/core/testing';

import {
    ActivatedRouteSnapshot,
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
    AdminNavigationService
} from '../services/admin-navigation.service';

import {
    TenantEffectivePermissions
} from '../models/tenant-effective-permissions.model';

import {
    adminEntryGuard
} from './admin-entry.guard';

describe('AdminEntryGuard', () => {

    const USER_ID =
        '11111111-1111-4111-8111-111111111111';

    const TENANT_ID =
        '22222222-2222-4222-8222-222222222222';

    const OTHER_ID =
        '33333333-3333-4333-8333-333333333333';

    let authenticated: boolean;

    let busy: boolean;

    let roleAllowed: boolean;

    let generation: number;

    let ready: boolean;

    let currentUser: AuthenticatedUser | null;

    let destination: string | null;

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

            role: 'TENANT_STAFF',

            context: 'TENANT'
        };
    }

    function response(): TenantEffectivePermissions {

        return {

            userId: USER_ID,

            tenantId: TENANT_ID,

            permissions: [
                'tenant.services.read'
            ]
        };
    }

    beforeEach(() => {

        authenticated = true;

        busy = false;

        roleAllowed = true;

        generation = 1;

        ready = true;

        currentUser = user();

        destination = '/admin/catalog/categories';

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

                        generation:
                            () => generation,

                        user:
                            () => currentUser
                    }
                },

                {
                    provide: TenantPermissionService,

                    useValue: {

                        refresh,

                        ready:
                            () => ready
                    }
                },

                {
                    provide: AdminNavigationService,

                    useValue: {

                        firstAuthorizedPath:
                            () => destination
                    }
                }
            ]
        });
    });

    async function execute(
        context: string = 'TENANT'
    ): Promise<string> {

        const route = {

            data: {
                context
            },

            parent: null

        } as unknown as ActivatedRouteSnapshot;

        const state = {

            url: '/admin'

        } as RouterStateSnapshot;

        const result =
            TestBed.runInInjectionContext(
                () => adminEntryGuard(route, state)
            );

        const value = await firstValueFrom(
            result as Observable<UrlTree>
        );

        expect(value).toBeInstanceOf(UrlTree);

        return TestBed.inject(Router)
            .serializeUrl(value);
    }

    it.each([

        '/admin/dashboard',

        '/admin/catalog/categories',

        '/admin/professionals',

        '/admin/availability'

    ])(
        'should redirect to authorized destination %s',
        async path => {

            destination = path;

            expect(
                await execute()
            ).toBe(path);

            expect(refresh).toHaveBeenCalledTimes(1);
        }
    );

    it('should deny users without an authorized destination', async () => {

        destination = null;

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should redirect anonymous users to login', async () => {

        authenticated = false;

        expect(
            await execute()
        ).toBe('/admin/login?returnUrl=%2Fadmin');

        expect(refresh).not.toHaveBeenCalled();
    });

    it.each(['PLATFORM', 'CUSTOMER'])(
        'should reject context %s',
        async context => {

            expect(
                await execute(context)
            ).toBe('/403');

            expect(refresh).not.toHaveBeenCalled();
        }
    );

    it('should reject missing administrative roles', async () => {

        roleAllowed = false;

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should reject a busy session', async () => {

        busy = true;

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should reject a missing user', async () => {

        currentUser = null;

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should reject an invalid user identity', async () => {

        currentUser = {

            ...user(),

            userId: 'invalid'
        };

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should reject an invalid tenant identity', async () => {

        currentUser = {

            ...user(),

            tenantId: 'invalid'
        };

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should reject invalid session generation', async () => {

        generation = -1;

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should reject mismatched permission user', async () => {

        refresh.mockReturnValueOnce(
            of({

                ...response(),

                userId: OTHER_ID
            })
        );

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should reject mismatched permission tenant', async () => {

        refresh.mockReturnValueOnce(
            of({

                ...response(),

                tenantId: OTHER_ID
            })
        );

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should reject permissions that are not ready', async () => {

        ready = false;

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should deny permission endpoint failures', async () => {

        refresh.mockReturnValueOnce(
            throwError(
                () => new Error('Permission loading failed')
            )
        );

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should deny empty permission responses', async () => {

        refresh.mockReturnValueOnce(EMPTY);

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should deny empty restoration responses', async () => {

        restoreSession.mockReturnValueOnce(EMPTY);

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should deny restoration failures', async () => {

        restoreSession.mockReturnValueOnce(
            throwError(
                () => new Error('Restoration failed')
            )
        );

        expect(
            await execute()
        ).toBe('/403');
    });

    it('should reject session replacement during loading', async () => {

        const pending =
            new Subject<TenantEffectivePermissions>();

        refresh.mockReturnValueOnce(pending);

        const result = execute();

        generation++;

        pending.next(response());

        pending.complete();

        expect(await result).toBe('/403');
    });

    it('should reject tenant replacement during loading', async () => {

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

        expect(await result).toBe('/403');
    });

    it('should reject logout during loading', async () => {

        const pending =
            new Subject<TenantEffectivePermissions>();

        refresh.mockReturnValueOnce(pending);

        const result = execute();

        authenticated = false;

        currentUser = null;

        generation++;

        pending.next(response());

        pending.complete();

        expect(await result).toBe('/403');
    });

    it('should reject revoked roles during loading', async () => {

        const pending =
            new Subject<TenantEffectivePermissions>();

        refresh.mockReturnValueOnce(pending);

        const result = execute();

        roleAllowed = false;

        pending.next(response());

        pending.complete();

        expect(await result).toBe('/403');
    });
});
