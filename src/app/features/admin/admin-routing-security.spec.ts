import {
    Component,
    signal
} from '@angular/core';

import {
    TestBed
} from '@angular/core/testing';

import {
    provideRouter,
    Route,
    Router,
    Routes
} from '@angular/router';

import {
    RouterTestingHarness
} from '@angular/router/testing';

import {
    Observable,
    of,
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
} from '../../core/auth/services/auth';

import {
    AuthenticatedUser,
    CONTEXT_ROLES
} from '../../core/auth/models/auth';

import {
    TenantPermissionService
} from '../../core/auth/services/tenant-permission.service';

import {
    TenantEffectivePermissions
} from '../../core/auth/models/tenant-effective-permissions.model';

import {
    TENANT_PERMISSIONS,
    TENANT_PERMISSION_CODES
} from '../../core/auth/constants/tenant-permissions.constants';

import {
    ADMIN_NAVIGATION_GROUPS
} from '../../core/auth/constants/admin-navigation.constants';

import {
    roleGuard
} from '../../core/auth/guards/role-guard';

import {
    tenantPermissionGuard
} from '../../core/auth/guards/tenant-permission.guard';

import {
    adminEntryGuard
} from '../../core/auth/guards/admin-entry.guard';

import {
    normalizeTenantRoutePermission
} from '../../core/auth/policies/tenant-route-permission.policy';

import {
    TENANT_ROUTE_PERMISSION_DATA_KEY
} from '../../core/auth/models/tenant-route-permission.model';

import {
    ADMIN_ROUTES
} from './admin-routing-module';

import {
    CATALOG_ROUTES
} from './catalog/catalog-routing.module';

import {
    PROFESSIONALS_ROUTES
} from './professionals/professionals-routing.module';

import {
    AVAILABILITY_ROUTES
} from './availability/availability-routing.module';

import { CUSTOMERS_ROUTES } from './customers/customers-routing.module';

import {
    BOOKINGS_ROUTES
} from './bookings/bookings-routing.module';

import { FINANCIAL_ROUTES } from './financial/financial-routing.module';
import { REPORT_ROUTES } from './reports/reports-routing.module';
import { NOTIFICATION_ROUTES } from './notifications/notifications-routing.module';

import {
    BookingsModule
} from './bookings/bookings.module';

import {
    BookingCreateComponent
} from './bookings/components/booking-create/booking-create.component';

import {
    BookingListComponent
} from './bookings/components/booking-list/booking-list.component';

import {
    BookingDetailsComponent
} from './bookings/components/booking-details/booking-details.component';

@Component({
  selector: 'app-test-authorized-content',

    standalone: true,

    template: '<p>Authorized administrative content</p>'
})
class AuthorizedContentComponent { canLeave(): boolean { return true; } }

@Component({
  selector: 'app-test-forbidden-content',

    standalone: true,

    template: '<p>Forbidden</p>'
})
class ForbiddenContentComponent { }

@Component({
  selector: 'app-test-login-content',

    standalone: true,

    template: '<p>Login</p>'
})
class LoginContentComponent { }

describe('AdminRoutingSecurity', () => {

    const USER_ID =
        '11111111-1111-4111-8111-111111111111';

    const TENANT_ID =
        '22222222-2222-4222-8222-222222222222';

    const OTHER_TENANT_ID =
        '33333333-3333-4333-8333-333333333333';

    const authenticated = signal(true);

    const busy = signal(false);

    const roleAllowed = signal(true);

    const generation = signal(1);

    const ready = signal(true);

    const granted = signal<readonly string[]>([]);

    const currentUser =
        signal<AuthenticatedUser | null>(null);

    let harness: RouterTestingHarness;

    let router: Router;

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

            permissions: granted()
        };
    }

    const refresh = vi.fn(
        (): Observable<TenantEffectivePermissions> =>
            of(response())
    );

    /*
     * Preserva as configurações de autorização
     * das rotas reais, substituindo apenas
     * os componentes de destino.
     */
    function replaceComponents(
        routes: Routes
    ): Routes {

        return routes.map(route => {

            if (route.redirectTo !== undefined) {

                return {
                    ...route
                };
            }

            if (route.component) {

                return {

                    ...route,

                    component: AuthorizedContentComponent
                };
            }

            return {
                ...route
            };
        });
    }

    function administrativeRoutes(): Routes {

        return ADMIN_ROUTES.map(route => {

            switch (route.path) {

                case 'catalog':

                    return {

                        path: route.path,

                        data: route.data,

                        canActivate: route.canActivate,

                        children:
                            replaceComponents(CATALOG_ROUTES)
                    };

                case 'professionals':

                    return {

                        path: route.path,

                        data: route.data,

                        canActivate: route.canActivate,

                        children:
                            replaceComponents(PROFESSIONALS_ROUTES)
                    };

                case 'availability':

                    return {

                        path: route.path,

                        data: route.data,

                        canActivate: route.canActivate,

                        children:
                            replaceComponents(AVAILABILITY_ROUTES)
                    };

                case 'customers':
                    return {
                        path: route.path,
                        data: route.data,
                        canActivate: route.canActivate,
                        children: replaceComponents(CUSTOMERS_ROUTES)
                    };

                case 'bookings':

                    return {
                        path: route.path,

                        data: route.data,

                        canActivate: route.canActivate,

                        children:
                            replaceComponents(BOOKINGS_ROUTES)
                    };

                case 'reports':
                    return { path: route.path, data: route.data, canActivate: route.canActivate, children: replaceComponents(REPORT_ROUTES) };

                case 'notifications':
                    return { path: route.path, data: route.data, canActivate: route.canActivate, children: replaceComponents(NOTIFICATION_ROUTES) };

                case 'financial':
                    return { path: route.path, data: route.data, canActivate: route.canActivate, children: replaceComponents(FINANCIAL_ROUTES) };

                default:

                    return replaceComponents([route])[0];
            }
        });
    }

    function testRoutes(): Routes {

        return [

            {
                path: 'admin/login',

                component: LoginContentComponent
            },

            {
                path: '403',

                component: ForbiddenContentComponent
            },

            {
                path: 'admin',

                canActivate: [roleGuard],

                canActivateChild: [roleGuard],

                data: {

                    context: 'TENANT',

                    roles: CONTEXT_ROLES.TENANT
                },

                children: administrativeRoutes()
            }
        ];
    }

    beforeEach(async () => {

        authenticated.set(true);

        busy.set(false);

        roleAllowed.set(true);

        generation.set(1);

        ready.set(true);

        granted.set([]);

        currentUser.set(user());

        refresh.mockReset();

        refresh.mockImplementation(
            () => of(response())
        );

        TestBed.configureTestingModule({

            providers: [

                provideRouter(testRoutes()),

                {
                    provide: AuthService,

                    useValue: {

                        restoreSession:
                            () => of(authenticated()),

                        isAuthenticated:
                            () => authenticated(),

                        busy:
                            () => busy(),

                        hasRole:
                            (roles: readonly string[]) => roleAllowed() && (roles.length !== 1 || roles[0] !== 'TENANT_OWNER' || currentUser()?.role === 'TENANT_OWNER'),

                        user:
                            () => currentUser(),

                        generation:
                            () => generation()
                    }
                },

                {
                    provide: TenantPermissionService,

                    useValue: {

                        refresh,

                        ready:
                            () => ready(),

                        loading:
                            () => false,

                        status:
                            () => ready()
                                ? 'ready'
                                : 'idle',

                        hasAllPermissions:
                            (required: readonly string[]) =>
                                ready()
                                && required.length > 0
                                && required.every(
                                    permission =>
                                        granted().includes(permission)
                                ),

                        hasAnyPermission:
                            (required: readonly string[]) =>
                                ready()
                                && required.some(
                                    permission =>
                                        granted().includes(permission)
                                )
                    }
                }
            ]
        });

        router = TestBed.inject(Router);

        harness = await RouterTestingHarness.create();
    });

    async function navigate(
        url: string
    ): Promise<string> {

        await harness.navigateByUrl(url);

        return router.url;
    }

    it('should redirect the administrative entry to dashboard when authorized', async () => {

        granted.set([
            TENANT_PERMISSIONS.DASHBOARD_OPERATIONAL_READ
        ]);

        expect(
            await navigate('/admin')
        ).toBe('/admin/dashboard');
    });

    it('should redirect catalog-only users to categories', async () => {

        granted.set([
            TENANT_PERMISSIONS.SERVICES_READ
        ]);

        expect(
            await navigate('/admin')
        ).toBe('/admin/catalog/categories');
    });

    it('should redirect professional-only users to professionals', async () => {

        granted.set([
            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ]);

        expect(
            await navigate('/admin')
        ).toBe('/admin/professionals');
    });

    it('should redirect availability-only users to availability', async () => {

        granted.set([
            TENANT_PERMISSIONS.AVAILABILITY_READ
        ]);

        expect(
            await navigate('/admin')
        ).toBe('/admin/availability');
    });

    const bookingId = '55555555-5555-4555-8555-555555555555';

    const creationPermissions = [
        TENANT_PERMISSIONS.BOOKINGS_READ,
        TENANT_PERMISSIONS.BOOKINGS_CREATE,
        TENANT_PERMISSIONS.CUSTOMERS_READ,
        TENANT_PERMISSIONS.SERVICES_READ,
        TENANT_PERMISSIONS.PROFESSIONALS_READ,
        TENANT_PERMISSIONS.AVAILABILITY_READ
    ] as const;

    function bookingCreationUrl(): string {

        const route = BOOKINGS_ROUTES.find(
            item => item.component === BookingCreateComponent
        );

        if (!route?.path || route.path.includes(':')) {
            throw new Error('Missing static administrative booking creation route.');
        }

        return `/admin/bookings/${route.path}`;
    }

    it('should open customer list and details with read permission only', async () => {
        granted.set([TENANT_PERMISSIONS.CUSTOMERS_READ]);
        expect(await navigate('/admin')).toBe('/admin/customers');
        expect(await navigate('/admin/customers/' + bookingId)).toBe('/admin/customers/' + bookingId);
        expect(await navigate('/admin/customers/new')).toBe('/403');
        expect(await navigate('/admin/customers/' + bookingId + '/edit')).toBe('/403');
    });

    it('should restrict customer link review to an owner with read permission', async () => {
        granted.set([TENANT_PERMISSIONS.CUSTOMERS_READ]);
        const path = '/admin/customers/' + bookingId + '/link-review';
        expect(await navigate(path)).toBe('/403');
        currentUser.set({ ...user(), role: 'TENANT_OWNER' });
        granted.set([]);
        expect(await navigate(path)).toBe('/403');
        granted.set([TENANT_PERMISSIONS.CUSTOMERS_READ]);
        expect(await navigate(path)).toBe(path);
    });

    it('should protect customer create and edit independently', async () => {
        granted.set([TENANT_PERMISSIONS.CUSTOMERS_READ, TENANT_PERMISSIONS.CUSTOMERS_CREATE]);
        expect(await navigate('/admin/customers/new')).toBe('/admin/customers/new');
        expect(await navigate('/admin/customers/' + bookingId + '/edit')).toBe('/403');
        granted.set([TENANT_PERMISSIONS.CUSTOMERS_READ, TENANT_PERMISSIONS.CUSTOMERS_UPDATE]);
        expect(await navigate('/admin/customers/' + bookingId + '/edit')).toBe('/admin/customers/' + bookingId + '/edit');
        expect(await navigate('/admin/customers/new')).toBe('/403');
    });

    it('should deny customer routes without permissions', async () => {
        granted.set([TENANT_PERMISSIONS.CUSTOMERS_CREATE, TENANT_PERMISSIONS.CUSTOMERS_UPDATE]);
        expect(await navigate('/admin/customers')).toBe('/403');
    });

    it.each([
        [TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ,'/admin/notifications'],
        [TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_READ,'/admin/notifications/preferences'],
        [TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_READ,'/admin/notifications/templates']
    ] as const)('protects communication route independently: %s', async (permission,path) => {
        granted.set([TENANT_PERMISSIONS.FINANCE_READ]);
        expect(await navigate(path)).toBe('/403');
        granted.set([permission]);
        expect(await navigate(path)).toBe(path);
    });

    it.each([
        [TENANT_PERMISSIONS.DASHBOARD_OPERATIONAL_READ,'/admin/reports/operational'],
        [TENANT_PERMISSIONS.DASHBOARD_FINANCIAL_READ,'/admin/reports/financial'],
        [TENANT_PERMISSIONS.DASHBOARD_PERFORMANCE_READ,'/admin/reports/performance']
    ] as const)('isolates report route: %s', async (permission,path) => {
        granted.set([TENANT_PERMISSIONS.FINANCE_READ]);
        expect(await navigate(path)).toBe('/403');
        granted.set([permission]);
        expect(await navigate(path)).toBe(path);
        for (const other of ['/admin/reports/operational','/admin/reports/financial','/admin/reports/performance']) {
            if (other !== path) expect(await navigate(other)).toBe('/403');
        }
    });

    it('should deny access to the financial area without finance read', async () => {
        granted.set([TENANT_PERMISSIONS.BOOKINGS_READ]);
        expect(await navigate('/admin/financial')).toBe('/403');
    });

    it('should allow finance read without booking or catalog permissions', async () => {
        granted.set([TENANT_PERMISSIONS.FINANCE_READ]);
        expect(await navigate('/admin/financial')).toBe('/admin/financial');
    });

    it('should lazy load the actual bookings module', async () => {

        const route = ADMIN_ROUTES.find(item => item.path === 'bookings');

        expect(route?.loadChildren).toBeTypeOf('function');
        expect(route?.component).toBeUndefined();

        const loaded = await route!.loadChildren!();
        expect(loaded).toBe(BookingsModule);
    });

    it('should route bookings-only users from the administrative entry', async () => {

        granted.set([TENANT_PERMISSIONS.BOOKINGS_READ]);

        expect(await navigate('/admin')).toBe('/admin/bookings');
    });

    it('should allow booking list and details with booking read alone', async () => {

        granted.set([TENANT_PERMISSIONS.BOOKINGS_READ]);

        expect(await navigate('/admin/bookings')).toBe('/admin/bookings');

        expect(await navigate(`/admin/bookings/${bookingId}`))
            .toBe(`/admin/bookings/${bookingId}`);
    });

    it('should deny the booking list without booking read', async () => {

        granted.set([TENANT_PERMISSIONS.BOOKINGS_MANAGE]);

        expect(await navigate('/admin/bookings')).toBe('/403');
    });

    it('should deny direct access to booking details without booking read', async () => {

        granted.set([TENANT_PERMISSIONS.BOOKINGS_CREATE]);

        expect(await navigate(`/admin/bookings/${bookingId}`)).toBe('/403');
    });

    it('should allow creation only with all six permissions', async () => {

        granted.set(creationPermissions);

        const url = bookingCreationUrl();

        expect(await navigate(url)).toBe(url);
    });

    it.each(creationPermissions)(
        'should deny booking creation without %s',
        async permission => {

            granted.set(creationPermissions.filter(code => code !== permission));

            expect(await navigate(bookingCreationUrl())).toBe('/403');
        }
    );

    it('should redirect anonymous booking access to login preserving the requested URL', async () => {

        authenticated.set(false);

        await navigate(`/admin/bookings/${bookingId}`);

        const tree = router.parseUrl(router.url);

        expect(router.url.startsWith('/admin/login')).toBe(true);
        expect(tree.queryParams['returnUrl']).toBe(`/admin/bookings/${bookingId}`);
    });

    it('should deny a booking permission response from another tenant', async () => {

        granted.set([TENANT_PERMISSIONS.BOOKINGS_READ]);

        refresh.mockReturnValueOnce(of({
            ...response(),
            tenantId: OTHER_TENANT_ID
        }));

        expect(await navigate('/admin/bookings')).toBe('/403');
    });

    it('should deny the next booking navigation after read permission revocation', async () => {

        granted.set([TENANT_PERMISSIONS.BOOKINGS_READ]);
        expect(await navigate('/admin/bookings')).toBe('/admin/bookings');

        granted.set([]);
        expect(await navigate(`/admin/bookings/${bookingId}`)).toBe('/403');
    });

    it('should preserve list and details route components', () => {

        expect(BOOKINGS_ROUTES.find(route => route.path === '')?.component)
            .toBe(BookingListComponent);

        expect(BOOKINGS_ROUTES.find(route => route.path === ':id')?.component)
            .toBe(BookingDetailsComponent);
    });

    it('should deny administrative entry without permissions', async () => {

        expect(
            await navigate('/admin')
        ).toBe('/403');
    });

    it('should not infer operational access from financial permissions', async () => {

        granted.set([
            TENANT_PERMISSIONS.DASHBOARD_FINANCIAL_READ
        ]);

        expect(
            await navigate('/admin')
        ).toBe('/admin/reports/financial');
        expect(await navigate('/admin/dashboard')).toBe('/403');
    });

    it('should redirect anonymous users to login', async () => {

        authenticated.set(false);

        expect(
            await navigate('/admin')
        ).toBe('/admin/login?returnUrl=%2Fadmin');
    });

    it('should deny direct dashboard access without permission', async () => {

        granted.set([
            TENANT_PERMISSIONS.SERVICES_READ
        ]);

        expect(
            await navigate('/admin/dashboard')
        ).toBe('/403');
    });

    it('should allow direct dashboard access with permission', async () => {

        granted.set([
            TENANT_PERMISSIONS.DASHBOARD_OPERATIONAL_READ
        ]);

        expect(
            await navigate('/admin/dashboard')
        ).toBe('/admin/dashboard');
    });

    it('should preserve the catalog default redirect', async () => {

        granted.set([
            TENANT_PERMISSIONS.SERVICES_READ
        ]);

        expect(
            await navigate('/admin/catalog')
        ).toBe('/admin/catalog/categories');
    });

    it('should allow catalog read access', async () => {

        granted.set([
            TENANT_PERMISSIONS.SERVICES_READ
        ]);

        expect(
            await navigate('/admin/catalog/services')
        ).toBe('/admin/catalog/services');
    });

    it('should deny category creation without management permission', async () => {

        granted.set([
            TENANT_PERMISSIONS.SERVICES_READ
        ]);

        expect(
            await navigate('/admin/catalog/categories/new')
        ).toBe('/403');
    });

    it('should allow category creation with required permissions', async () => {

        granted.set([

            TENANT_PERMISSIONS.SERVICES_READ,

            TENANT_PERMISSIONS.SERVICES_MANAGE
        ]);

        expect(
            await navigate('/admin/catalog/categories/new')
        ).toBe('/admin/catalog/categories/new');
    });

    it('should deny service editing without management permission', async () => {

        granted.set([
            TENANT_PERMISSIONS.SERVICES_READ
        ]);

        expect(
            await navigate(
                '/admin/catalog/services/123/edit'
            )
        ).toBe('/403');
    });

    it('should allow service editing with required permissions', async () => {

        granted.set([

            TENANT_PERMISSIONS.SERVICES_READ,

            TENANT_PERMISSIONS.SERVICES_MANAGE
        ]);

        expect(
            await navigate(
                '/admin/catalog/services/123/edit'
            )
        ).toBe('/admin/catalog/services/123/edit');
    });

    it('should deny professional creation without management permission', async () => {

        granted.set([
            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ]);

        expect(
            await navigate('/admin/professionals/new')
        ).toBe('/403');
    });

    it('should allow professional creation with required permissions', async () => {

        granted.set([

            TENANT_PERMISSIONS.PROFESSIONALS_READ,

            TENANT_PERMISSIONS.PROFESSIONALS_MANAGE
        ]);

        expect(
            await navigate('/admin/professionals/new')
        ).toBe('/admin/professionals/new');
    });

    it('should deny professional associations without catalog access', async () => {

        granted.set([

            TENANT_PERMISSIONS.PROFESSIONALS_READ,

            TENANT_PERMISSIONS.PROFESSIONALS_MANAGE
        ]);

        expect(
            await navigate(
                '/admin/professionals/123/services'
            )
        ).toBe('/403');
    });

    it('should allow professional associations with all dependencies', async () => {

        granted.set([

            TENANT_PERMISSIONS.PROFESSIONALS_READ,

            TENANT_PERMISSIONS.PROFESSIONALS_MANAGE,

            TENANT_PERMISSIONS.SERVICES_READ
        ]);

        expect(
            await navigate(
                '/admin/professionals/123/services'
            )
        ).toBe('/admin/professionals/123/services');
    });

    it('should deny weekly hours without professional access', async () => {

        granted.set([
            TENANT_PERMISSIONS.AVAILABILITY_READ
        ]);

        expect(
            await navigate(
                '/admin/availability/weekly-hours'
            )
        ).toBe('/403');
    });

    it('should allow weekly hours with required read permissions', async () => {

        granted.set([

            TENANT_PERMISSIONS.AVAILABILITY_READ,

            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ]);

        expect(
            await navigate(
                '/admin/availability/weekly-hours'
            )
        ).toBe('/admin/availability/weekly-hours');
    });

    it('should deny block creation without management permission', async () => {

        granted.set([

            TENANT_PERMISSIONS.AVAILABILITY_READ,

            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ]);

        expect(
            await navigate(
                '/admin/availability/blocks/new'
            )
        ).toBe('/403');
    });

    it('should allow block creation with all required permissions', async () => {

        granted.set([

            TENANT_PERMISSIONS.AVAILABILITY_READ,

            TENANT_PERMISSIONS.AVAILABILITY_MANAGE,

            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ]);

        expect(
            await navigate(
                '/admin/availability/blocks/new'
            )
        ).toBe('/admin/availability/blocks/new');
    });

    it('should allow slot consultation with required permissions', async () => {

        granted.set([

            TENANT_PERMISSIONS.AVAILABILITY_READ,

            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ]);

        expect(
            await navigate(
                '/admin/availability/slots'
            )
        ).toBe('/admin/availability/slots');
    });

    it('should deny navigation after permission revocation', async () => {

        granted.set([
            TENANT_PERMISSIONS.SERVICES_READ
        ]);

        expect(
            await navigate('/admin/catalog/categories')
        ).toBe('/admin/catalog/categories');

        granted.set([]);

        expect(
            await navigate('/admin/catalog/services')
        ).toBe('/403');
    });

    it('should deny navigation when permission loading fails', async () => {

        refresh.mockReturnValueOnce(
            throwError(
                () => new Error('Backend unavailable')
            )
        );

        expect(
            await navigate('/admin/dashboard')
        ).toBe('/403');
    });

    it('should deny a response belonging to another tenant', async () => {

        granted.set(TENANT_PERMISSION_CODES);

        refresh.mockReturnValueOnce(
            of({

                ...response(),

                tenantId: OTHER_TENANT_ID
            })
        );

        expect(
            await navigate('/admin/dashboard')
        ).toBe('/403');
    });

    it('should deny administrative access without an eligible role', async () => {

        granted.set(TENANT_PERMISSION_CODES);

        roleAllowed.set(false);

        expect(
            await navigate('/admin/dashboard')
        ).toBe('/403');
    });

    it('should not grant implicit owner navigation', async () => {

        currentUser.set({

            ...user(),

            role: 'TENANT_OWNER'
        });

        expect(
            await navigate('/admin/dashboard')
        ).toBe('/403');
    });

    it('should preserve the requested destination during login redirect', async () => {

        authenticated.set(false);

        await navigate('/admin/catalog/categories?page=2');

        const tree = router.parseUrl(router.url);

        expect(
            tree.queryParams['returnUrl']
        ).toBe('/admin/catalog/categories?page=2');
    });

    describe('Route configuration integrity', () => {

        const featureRoutes: readonly Route[] = [

            ...ADMIN_ROUTES.filter(
                route => route.path === 'dashboard'
            ),

            ...CATALOG_ROUTES.filter(
                route => route.component !== undefined
            ),

            ...PROFESSIONALS_ROUTES.filter(
                route => route.component !== undefined
            ),

            ...AVAILABILITY_ROUTES.filter(
                route => route.component !== undefined
            ),

            ...CUSTOMERS_ROUTES.filter(
                route => route.component !== undefined
            ),

            ...BOOKINGS_ROUTES.filter(
                route => route.component !== undefined
            ),
            ...FINANCIAL_ROUTES.filter(route => route.component !== undefined),
            ...NOTIFICATION_ROUTES.filter(route => route.component !== undefined),
            ...REPORT_ROUTES.filter(route => route.component !== undefined)
        ];

        it('should protect every implemented feature route', () => {

            expect(featureRoutes).toHaveLength(34);

            for (const route of featureRoutes) {

                expect(
                    route.canActivate
                ).toContain(tenantPermissionGuard);

                expect(
                    normalizeTenantRoutePermission(
                        route.data?.[
                        TENANT_ROUTE_PERMISSION_DATA_KEY
                        ]
                    )
                ).not.toBeNull();
            }
        });

        it('should protect the administrative entry', () => {

            const entry = ADMIN_ROUTES.find(
                route => route.path === ''
            );

            expect(entry).toBeDefined();

            expect(entry?.pathMatch).toBe('full');

            expect(
                entry?.canActivate
            ).toContain(adminEntryGuard);

            expect(
                entry?.redirectTo
            ).toBeUndefined();
        });

        it('should keep navigation requirements consistent with real routes', () => {

            const routesByPath = new Map<string, Route>();

            // Protected lazy-loaded website editor.

            const websiteRoute = ADMIN_ROUTES.find(
                route => route.path === 'website'
            );

            if (!websiteRoute) {
                throw new Error(
                    'Website editor route is missing'
                );
            }

            expect(
                typeof websiteRoute.loadChildren
            ).toBe('function');

            expect(
                websiteRoute.canActivate
            ).toContain(tenantPermissionGuard);

            expect(
                websiteRoute.redirectTo
            ).toBeUndefined();

            routesByPath.set(
                '/admin/website',
                websiteRoute
            );


            for (const route of ADMIN_ROUTES) {

                if (route.component) {

                    routesByPath.set(
                        `/admin/${route.path}`,
                        route
                    );
                }
            }

            const modules = [

                {
                    prefix: '/admin/catalog',

                    routes: CATALOG_ROUTES
                },

                {
                    prefix: '/admin/professionals',

                    routes: PROFESSIONALS_ROUTES
                },

                {
                    prefix: '/admin/availability',

                    routes: AVAILABILITY_ROUTES
                },
                {
                    prefix: '/admin/customers',
                    routes: CUSTOMERS_ROUTES
                },
                {
                    prefix: '/admin/bookings',

                    routes: BOOKINGS_ROUTES
                },
                { prefix: '/admin/financial', routes: FINANCIAL_ROUTES },
                { prefix: '/admin/notifications', routes: NOTIFICATION_ROUTES },
                { prefix: '/admin/reports', routes: REPORT_ROUTES }
            ];

            for (const module of modules) {

                for (const route of module.routes) {

                    if (!route.component) {

                        continue;
                    }

                    const path = route.path

                        ? `${module.prefix}/${route.path}`

                        : module.prefix;

                    routesByPath.set(path, route);
                }
            }

            for (const group of ADMIN_NAVIGATION_GROUPS) {

                for (const item of group.items) {

                    const route =
                        routesByPath.get(item.path);

                    expect(route).toBeDefined();

                    expect(
                        normalizeTenantRoutePermission(
                            route?.data?.[
                            TENANT_ROUTE_PERMISSION_DATA_KEY
                            ]
                        )
                    ).toEqual(item.requirement);
                }
            }
        });
    });
});
