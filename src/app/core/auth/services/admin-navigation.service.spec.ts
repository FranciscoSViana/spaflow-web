import { signal } from '@angular/core';

import {
    TestBed
} from '@angular/core/testing';

import {
    beforeEach,
    describe,
    expect,
    it
} from 'vitest';

import {
    AuthService
} from './auth';

import {
    TenantPermissionService
} from './tenant-permission.service';

import {
    AdminNavigationService
} from './admin-navigation.service';

import {
    TENANT_PERMISSIONS,
    TENANT_PERMISSION_CODES
} from '../constants/tenant-permissions.constants';

import {
    ADMIN_NAVIGATION_GROUPS
} from '../constants/admin-navigation.constants';

describe('AdminNavigationService', () => {

    let service: AdminNavigationService;

    const authenticated = signal(true);

    const busy = signal(false);

    const roleAllowed = signal(true);

    const ready = signal(true);

    const loading = signal(false);

    const failed = signal(false);

    const granted = signal<readonly string[]>([]);

    beforeEach(() => {

        authenticated.set(true);

        busy.set(false);

        roleAllowed.set(true);

        ready.set(true);

        loading.set(false);

        failed.set(false);

        granted.set([]);

        TestBed.configureTestingModule({

            providers: [

                {
                    provide: AuthService,

                    useValue: {

                        isAuthenticated:
                            () => authenticated(),

                        busy:
                            () => busy(),

                        hasRole:
                            () => roleAllowed()
                    }
                },

                {
                    provide: TenantPermissionService,

                    useValue: {

                        ready:
                            () => ready(),

                        loading:
                            () => loading(),

                        status:
                            () => failed()
                                ? 'error'
                                : ready()
                                    ? 'ready'
                                    : loading()
                                        ? 'loading'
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

        service = TestBed.inject(
            AdminNavigationService
        );
    });

    function paths(): readonly string[] {

        return service.groups().flatMap(
            group => group.items.map(
                item => item.path
            )
        );
    }

    it('should deny navigation without permissions', () => {

        expect(service.groups()).toEqual([]);

        expect(service.hasNavigation()).toBe(false);

        expect(
            service.firstAuthorizedPath()
        ).toBeNull();
    });

    it('should expose all authorized navigation items', () => {

        granted.set(TENANT_PERMISSION_CODES);

        expect(service.groups()).toHaveLength(8);

        expect(paths()).toHaveLength(18);
        expect(paths()).toContain('/admin/website');

        expect(
            service.firstAuthorizedPath()
        ).toBe('/admin/dashboard');
    });

    it('should expose only the financial area with finance read', () => {
        granted.set([TENANT_PERMISSIONS.FINANCE_READ]);
        expect(paths()).toEqual(['/admin/financial']);
        granted.set([]);
        expect(paths()).toEqual([]);
    });

    it.each([
        [TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ, '/admin/notifications'],
        [TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_READ, '/admin/notifications/preferences'],
        [TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_READ, '/admin/notifications/templates']
    ] as const)('exposes only the notification area for %s', (permission, path) => {
        granted.set([permission]);
        expect(paths()).toEqual([path]);
    });

    it('does not infer notification reads from management permissions', () => {
        granted.set([TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_MANAGE,TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_MANAGE]);
        expect(paths()).toEqual([]);
    });

    it('should expose the operational dashboard and agenda reports', () => {

        granted.set([
            TENANT_PERMISSIONS.DASHBOARD_OPERATIONAL_READ
        ]);

        expect(paths()).toEqual([
            '/admin/dashboard',
            '/admin/reports/operational'
        ]);
    });

    it('should expose only catalog navigation', () => {

        granted.set([
            TENANT_PERMISSIONS.SERVICES_READ
        ]);

        expect(paths()).toEqual([
            '/admin/catalog/categories',
            '/admin/catalog/services'
        ]);

        expect(
            service.firstAuthorizedPath()
        ).toBe('/admin/catalog/categories');
    });

    it('should expose only professional navigation', () => {

        granted.set([
            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ]);

        expect(paths()).toEqual([
            '/admin/professionals'
        ]);
    });

    it('should expose availability overview without professional access', () => {

        granted.set([
            TENANT_PERMISSIONS.AVAILABILITY_READ
        ]);

        expect(paths()).toEqual([
            '/admin/availability'
        ]);
    });

    it('should expose availability operations with required dependencies', () => {

        granted.set([
            TENANT_PERMISSIONS.AVAILABILITY_READ,
            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ]);

        expect(paths()).toEqual([
            '/admin/professionals',
            '/admin/availability',
            '/admin/availability/weekly-hours',
            '/admin/availability/blocks',
            '/admin/availability/slots'
        ]);
    });

    it('should expose customers only with read permission', () => {
        granted.set([TENANT_PERMISSIONS.CUSTOMERS_READ]);
        expect(paths()).toEqual(['/admin/customers']);
        granted.set([TENANT_PERMISSIONS.CUSTOMERS_CREATE, TENANT_PERMISSIONS.CUSTOMERS_UPDATE]);
        expect(paths()).toEqual([]);
    });

    it('should expose bookings without other module permissions', () => {

        granted.set([TENANT_PERMISSIONS.BOOKINGS_READ]);

        expect(paths()).toEqual(['/admin/bookings']);
        expect(service.firstAuthorizedPath()).toBe('/admin/bookings');
    });

    it('should not infer booking read from create, manage or override', () => {

        granted.set([
            TENANT_PERMISSIONS.BOOKINGS_CREATE,
            TENANT_PERMISSIONS.BOOKINGS_MANAGE,
            TENANT_PERMISSIONS.BOOKINGS_POLICY_OVERRIDE
        ]);

        expect(paths()).toEqual([]);
        expect(service.firstAuthorizedPath()).toBeNull();
    });

    it('should remove bookings when booking read is revoked', () => {

        granted.set([TENANT_PERMISSIONS.BOOKINGS_READ]);
        expect(paths()).toContain('/admin/bookings');

        granted.set([TENANT_PERMISSIONS.BOOKINGS_MANAGE]);
        expect(paths()).not.toContain('/admin/bookings');
    });

    it('should preserve availability as the first authorized agenda destination', () => {

        granted.set([
            TENANT_PERMISSIONS.AVAILABILITY_READ,
            TENANT_PERMISSIONS.BOOKINGS_READ
        ]);

        expect(paths()).toEqual([
            '/admin/availability',
            '/admin/bookings'
        ]);

        expect(service.firstAuthorizedPath()).toBe('/admin/availability');
    });

    it('should not infer read permissions from manage permissions', () => {

        granted.set([
            TENANT_PERMISSIONS.SERVICES_MANAGE,
            TENANT_PERMISSIONS.PROFESSIONALS_MANAGE,
            TENANT_PERMISSIONS.AVAILABILITY_MANAGE
        ]);

        expect(paths()).toEqual([]);
    });

    it('should not infer operational dashboard access from financial access', () => {

        granted.set([
            TENANT_PERMISSIONS.DASHBOARD_FINANCIAL_READ
        ]);

        expect(paths()).toEqual(['/admin/reports/financial']);
    });

    it('should expose performance reports independently', () => {
        granted.set([TENANT_PERMISSIONS.DASHBOARD_PERFORMANCE_READ]);
        expect(paths()).toEqual(['/admin/reports/performance']);
    });

    it('should hide navigation during logout', () => {

        granted.set(TENANT_PERMISSION_CODES);

        expect(service.hasNavigation()).toBe(true);

        authenticated.set(false);

        expect(service.hasNavigation()).toBe(false);
    });

    it('should hide navigation during authentication operations', () => {

        granted.set(TENANT_PERMISSION_CODES);

        busy.set(true);

        expect(paths()).toEqual([]);
    });

    it('should hide navigation without an administrative role', () => {

        granted.set(TENANT_PERMISSION_CODES);

        roleAllowed.set(false);

        expect(paths()).toEqual([]);
    });

    it('should hide navigation while permissions are loading', () => {

        granted.set(TENANT_PERMISSION_CODES);

        ready.set(false);

        loading.set(true);

        expect(service.loading()).toBe(true);

        expect(paths()).toEqual([]);
    });

    it('should hide navigation after permission loading failure', () => {

        granted.set(TENANT_PERMISSION_CODES);

        ready.set(false);

        failed.set(true);

        expect(service.failed()).toBe(true);

        expect(paths()).toEqual([]);
    });

    it('should react to revoked permissions', () => {

        granted.set([
            TENANT_PERMISSIONS.SERVICES_READ
        ]);

        expect(paths()).toHaveLength(2);

        granted.set([]);

        expect(paths()).toEqual([]);
    });

    it('should react to newly granted permissions', () => {

        expect(paths()).toEqual([]);

        granted.set([
            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ]);

        expect(paths()).toEqual([
            '/admin/professionals'
        ]);
    });

    it('should preserve immutable navigation groups', () => {

        granted.set(TENANT_PERMISSION_CODES);

        expect(
            Object.isFrozen(service.groups())
        ).toBe(true);

        for (const group of service.groups()) {

            expect(
                Object.isFrozen(group)
            ).toBe(true);

            expect(
                Object.isFrozen(group.items)
            ).toBe(true);
        }
    });

    it('should configure unique navigation paths', () => {

        const configuredPaths =
            ADMIN_NAVIGATION_GROUPS.flatMap(
                group => group.items.map(
                    item => item.path
                )
            );

        expect(
            new Set(configuredPaths).size
        ).toBe(configuredPaths.length);
    });

    it('should configure only administrative destinations', () => {

        const items =
            ADMIN_NAVIGATION_GROUPS.flatMap(
                group => group.items
            );

        expect(
            items.every(
                item => item.path.startsWith('/admin/')
            )
        ).toBe(true);
    });

    it('should not configure empty permission requirements', () => {

        const items =
            ADMIN_NAVIGATION_GROUPS.flatMap(
                group => group.items
            );

        expect(
            items.every(
                item =>
                    item.requirement.permissions.length > 0
            )
        ).toBe(true);
    });
});
