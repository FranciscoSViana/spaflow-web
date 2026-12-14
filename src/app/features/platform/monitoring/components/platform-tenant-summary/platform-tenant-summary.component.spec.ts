import {
    CommonModule
} from '@angular/common';

import {
    signal
} from '@angular/core';

import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    RouterModule,
    provideRouter
} from '@angular/router';

import {
    EMPTY,
    Subject,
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
    PlatformAccessSessionService,
    PlatformAccessSessionSnapshot
} from '../../../access/platform-access-session.service';

import {
    PlatformTenantSummary
} from '../../models/platform-tenant-summary.model';

import {
    PlatformMonitoringService
} from '../../services/platform-monitoring.service';

import {
    PlatformTenantSummaryComponent
} from './platform-tenant-summary.component';

describe('PlatformTenantSummaryComponent', () => {

    let fixture:
        ComponentFixture<PlatformTenantSummaryComponent>;

    let component:
        PlatformTenantSummaryComponent;

    const ownerId =
        '11111111-1111-4111-8111-111111111111';

    const session =
        signal<PlatformAccessSessionSnapshot | null>(null);

    const summary: PlatformTenantSummary = {

        total: 10,

        trial: 2,

        active: 5,

        suspended: 1,

        cancelled: 2
    };

    const monitoring = {

        summarizeTenants: vi.fn()
    };

    const sessions = {

        capture: () => session(),

        isCurrent: (
            snapshot: PlatformAccessSessionSnapshot | null
        ) => {

            const current = session();

            return current !== null

                && snapshot !== null

                && current.userId === snapshot.userId

                && current.generation === snapshot.generation;
        }
    };

    function createComponent(): void {

        fixture = TestBed.createComponent(
            PlatformTenantSummaryComponent
        );

        component =
            fixture.componentInstance;

        fixture.detectChanges();
    }

    beforeEach(async () => {

        vi.resetAllMocks();

        session.set({

            userId: ownerId,

            generation: 1
        });

        monitoring.summarizeTenants
            .mockReturnValue(of(summary));

        await TestBed.configureTestingModule({

            declarations: [
                PlatformTenantSummaryComponent
            ],

            imports: [
                CommonModule,
                RouterModule
            ],

            providers: [

                provideRouter([]),

                {
                    provide: PlatformMonitoringService,
                    useValue: monitoring
                },

                {
                    provide: PlatformAccessSessionService,
                    useValue: sessions
                }
            ]

        }).compileComponents();
    });

    it('should create the component', () => {

        createComponent();

        expect(component).toBeTruthy();
    });

    it('should load the tenant summary', () => {

        createComponent();

        expect(
            component.summary()
        ).toEqual(summary);

        expect(
            component.loading()
        ).toBe(false);
    });

    it('should calculate four status indicators', () => {

        createComponent();

        expect(
            component.indicators()
        ).toHaveLength(4);

        expect(
            component.indicators()[0]
        ).toEqual({

            status: 'ACTIVE',

            label: 'Ativos',

            value: 5,

            percentage: 50
        });
    });

    it('should calculate percentages totaling one hundred', () => {

        createComponent();

        const total =
            component.indicators().reduce(

                (sum, item) =>
                    sum + item.percentage,

                0
            );

        expect(total).toBeCloseTo(100);
    });

    it('should handle zero tenants', () => {

        monitoring.summarizeTenants
            .mockReturnValue(of({

                total: 0,

                trial: 0,

                active: 0,

                suspended: 0,

                cancelled: 0
            }));

        createComponent();

        expect(
            component.indicators().every(
                indicator =>
                    indicator.percentage === 0
            )
        ).toBe(true);
    });

    it('should not query without an authenticated session', () => {

        session.set(null);

        createComponent();

        expect(
            monitoring.summarizeTenants
        ).not.toHaveBeenCalled();

        expect(
            component.summary()
        ).toBeNull();
    });

    it('should handle request failure', () => {

        monitoring.summarizeTenants
            .mockReturnValue(

                throwError(
                    () => new Error('Unavailable')
                )
            );

        createComponent();

        expect(
            component.error()
        ).not.toBeNull();

        expect(
            component.summary()
        ).toBeNull();

        expect(
            component.loading()
        ).toBe(false);
    });

    it('should handle an empty observable', () => {

        monitoring.summarizeTenants
            .mockReturnValue(EMPTY);

        createComponent();

        expect(
            component.error()
        ).not.toBeNull();

        expect(
            component.loading()
        ).toBe(false);
    });

    it('should reload the summary', () => {

        createComponent();

        component.reload();

        expect(
            monitoring.summarizeTenants
        ).toHaveBeenCalledTimes(2);
    });

    it('should prevent concurrent requests', () => {

        const pending =
            new Subject<PlatformTenantSummary>();

        monitoring.summarizeTenants
            .mockReturnValue(pending);

        createComponent();

        component.reload();

        expect(
            monitoring.summarizeTenants
        ).toHaveBeenCalledTimes(1);

        pending.next(summary);

        expect(
            component.loading()
        ).toBe(false);
    });

    it('should clear summary immediately after session changes', () => {

        createComponent();

        session.set(null);

        expect(
            component.summary()
        ).toBeNull();

        expect(
            component.indicators()
        ).toHaveLength(0);

        fixture.detectChanges();

        expect(
            component.loading()
        ).toBe(false);
    });

    it('should discard obsolete session responses', () => {

        const pending =
            new Subject<PlatformTenantSummary>();

        monitoring.summarizeTenants
            .mockReturnValue(pending);

        createComponent();

        session.set(null);

        pending.next(summary);

        expect(
            component.summary()
        ).toBeNull();
    });

    it('should reload after session generation changes', () => {

        createComponent();

        session.set({

            userId: ownerId,

            generation: 2
        });

        fixture.detectChanges();

        expect(
            monitoring.summarizeTenants
        ).toHaveBeenCalledTimes(2);
    });

    it('should cancel pending requests on destruction', () => {

        const pending =
            new Subject<PlatformTenantSummary>();

        monitoring.summarizeTenants
            .mockReturnValue(pending);

        createComponent();

        expect(
            pending.observed
        ).toBe(true);

        fixture.destroy();

        expect(
            pending.observed
        ).toBe(false);
    });

    it('should render four indicators', () => {

        createComponent();

        const element: HTMLElement =
            fixture.nativeElement;

        expect(

            element.querySelectorAll(
                '.summary-indicator'
            )

        ).toHaveLength(4);
    });
});
