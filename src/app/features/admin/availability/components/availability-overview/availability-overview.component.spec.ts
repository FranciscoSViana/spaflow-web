import { signal as authorizationSignal } from '@angular/core';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS, TenantPermissionCode } from '../../../../../core/auth/constants/tenant-permissions.constants';

import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    RouterModule,
    provideRouter
} from '@angular/router';

import {
    beforeEach,
    describe,
    expect,
    it
} from 'vitest';

import {
    AvailabilityOverviewComponent
} from './availability-overview.component';

describe('AvailabilityOverviewComponent', () => {

    let fixture:
        ComponentFixture<AvailabilityOverviewComponent>;

    let component: AvailabilityOverviewComponent;

    let element: HTMLElement;

    const AUTH_READ = TENANT_PERMISSIONS.AVAILABILITY_READ;
    const AUTH_MANAGE = TENANT_PERMISSIONS.AVAILABILITY_MANAGE;
    const AUTH_PROFESSIONALS_READ = TENANT_PERMISSIONS.PROFESSIONALS_READ;

    const AUTH_ALL: readonly TenantPermissionCode[] = [
        AUTH_READ,
        AUTH_MANAGE,
        AUTH_PROFESSIONALS_READ
    ];

    const AUTH_READ_ONLY: readonly TenantPermissionCode[] = [
        AUTH_READ,
        AUTH_PROFESSIONALS_READ
    ];

    const granted = authorizationSignal<readonly TenantPermissionCode[]>(AUTH_ALL);
    const permissionReady = authorizationSignal(true);

    const actionAuthorization = {
        canExecute: (required: readonly TenantPermissionCode[]): boolean =>
            permissionReady() &&
            required.every(permission => granted().includes(permission))
    };

    beforeEach(async () => {
        granted.set(AUTH_ALL);
        permissionReady.set(true);

        await TestBed.configureTestingModule({

            declarations: [
                AvailabilityOverviewComponent
            ],

            imports: [
                RouterModule
            ],

            providers: [
                provideRouter([])
            ]

        }).overrideComponent(AvailabilityOverviewComponent, {
            set: {
                providers: [{
                    provide: TenantActionAuthorizationService,
                    useValue: actionAuthorization
                }]
            }
        }).compileComponents();

        fixture = TestBed.createComponent(
            AvailabilityOverviewComponent
        );

        component = fixture.componentInstance;

        element = fixture.nativeElement as HTMLElement;

        fixture.detectChanges();
    });

    it('should create component', () => {

        expect(component).toBeTruthy();
    });

    it('should expose three navigation items', () => {

        expect(component.navigationItems)
            .toHaveLength(3);
    });

    it('should render page heading', () => {

        expect(
            element.querySelector('h1')?.textContent
        ).toContain('Disponibilidade');
    });

    it('should render three navigation cards', () => {

        expect(
            element.querySelectorAll('.availability-card')
        ).toHaveLength(3);
    });

    it('should render weekly hours route', () => {

        expect(
            element.querySelector(
                'a[href="/admin/availability/weekly-hours"]'
            )
        ).not.toBeNull();
    });

    it('should render time blocks route', () => {

        expect(
            element.querySelector(
                'a[href="/admin/availability/blocks"]'
            )
        ).not.toBeNull();
    });

    it('should render available slots route', () => {

        expect(
            element.querySelector(
                'a[href="/admin/availability/slots"]'
            )
        ).not.toBeNull();
    });

    it('should render dashboard navigation', () => {

        expect(
            element.querySelector(
                'a[href="/admin/dashboard"]'
            )
        ).not.toBeNull();
    });

    it('should expose immutable navigation items', () => {

        expect(
            Object.isFrozen(component.navigationItems)
        ).toBe(true);

        for (const item of component.navigationItems) {

            expect(Object.isFrozen(item)).toBe(true);
        }
    });

    it('should use unique navigation identifiers', () => {

        const identifiers: Set<string> = new Set(
            component.navigationItems.map(
                item => item.id
            )
        );

        expect(identifiers.size).toBe(3);
    });

    it('should associate section with its heading', () => {

        expect(
            element.querySelector('section')
                ?.getAttribute('aria-labelledby')
        ).toBe('availability-title');
    });

    it('should hide decorative icons from assistive technology', () => {

        const icons: NodeListOf<Element> =
            element.querySelectorAll('.availability-icon');

        expect(icons.length).toBe(3);

        for (const icon of icons) {

            expect(
                icon.getAttribute('aria-hidden')
            ).toBe('true');
        }
    });

    it('should explain booking conflict protection', () => {

        expect(
            element.querySelector(
                '.availability-information'
            )?.textContent
        ).toContain('agendamentos existentes');
    });


    it('should hide navigation without availability permission', () => {
        granted.set([AUTH_PROFESSIONALS_READ]);
        fixture.detectChanges();

        expect(component.canAccess()).toBe(false);
        expect(element.querySelectorAll('.availability-card')).toHaveLength(0);
    });

    it('should hide consultation links without professionals permission', () => {
        granted.set([AUTH_READ]);
        fixture.detectChanges();

        expect(element.querySelectorAll('.availability-card')).toHaveLength(0);
        expect(element.querySelector('a[href="/admin/dashboard"]')).not.toBeNull();
    });

    it('should preserve consultation navigation for read-only users', () => {
        granted.set(AUTH_READ_ONLY);
        fixture.detectChanges();

        expect(component.canAccess()).toBe(true);
        expect(component.canManage()).toBe(false);
        expect(element.querySelectorAll('.availability-card')).toHaveLength(3);
    });

    it('should hide navigation while permissions are unavailable', () => {
        permissionReady.set(false);
        fixture.detectChanges();

        expect(component.canAccess()).toBe(false);
        expect(element.querySelector('[role="alert"]')).not.toBeNull();
    });
});
