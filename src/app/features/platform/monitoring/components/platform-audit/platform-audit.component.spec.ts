import { PlatformRecordPickerComponent } from '../../../access/components/platform-record-picker/platform-record-picker.component';
import {
    CommonModule
} from '@angular/common';

import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    signal
} from '@angular/core';

import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    ReactiveFormsModule
} from '@angular/forms';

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
    PlatformAuditQueryRequest
} from '../../requests/platform-audit-query.request';

import {
    PlatformAuditPageResponse
} from '../../responses/platform-audit-page.response';

import {
    PlatformMonitoringService
} from '../../services/platform-monitoring.service';

import {
    PlatformAuditComponent
} from './platform-audit.component';

describe('PlatformAuditComponent', () => {

    let fixture:
        ComponentFixture<PlatformAuditComponent>;

    let component:
        PlatformAuditComponent;

    const ownerId =
        '11111111-1111-4111-8111-111111111111';

    const tenantId =
        '22222222-2222-4222-8222-222222222222';

    const session =
        signal<PlatformAccessSessionSnapshot | null>(null);

    const monitoring = {

        findAuditEvents: vi.fn()
    };

    const sessions = {

        capture: () => session(),

        isCurrent: (
            snapshot: PlatformAccessSessionSnapshot | null
        ) => {

            const current =
                session();

            return current !== null

                && snapshot !== null

                && current.userId === snapshot.userId

                && current.generation === snapshot.generation;
        }
    };

    function createPage(
        query: PlatformAuditQueryRequest
    ): PlatformAuditPageResponse {

        const content = Array.from(

            {
                length: query.size
            },

            (_, index) => ({

                id:
                    `11111111-1111-4111-8111-${String(index + 1).padStart(12, '0')}`,

                source: 'ACCESS' as const,

                actorUserId: ownerId,

                targetUserId: null,

                tenantId,

                action: 'SUPPORT_GRANT_REVOKED',

                outcome: null,

                createdAt: query.from
            })
        );

        return {

            content,

            page: query.page,

            size: query.size,

            totalElements: query.size * 3,

            totalPages: 3
        };
    }

    function createComponent(): void {

        fixture = TestBed.createComponent(
            PlatformAuditComponent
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

        monitoring.findAuditEvents
            .mockImplementation(

                (query: PlatformAuditQueryRequest) =>

                    of(createPage(query))
            );

        await TestBed.configureTestingModule({

            declarations: [
                PlatformAuditComponent,
                PlatformRecordPickerComponent
            ],

            imports: [

                CommonModule,

                ReactiveFormsModule,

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

    it('should create the audit component', () => {

        createComponent();

        expect(component).toBeTruthy();
    });

    it('should load initial audit events', () => {

        createComponent();

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenCalledTimes(1);

        expect(
            component.events()
        ).toHaveLength(20);

        expect(
            component.loading()
        ).toBe(false);
    });

    it('should use a seven day default period', () => {

        createComponent();

        const query =
            monitoring.findAuditEvents
                .mock.calls[0][0] as PlatformAuditQueryRequest;

        const duration =
            Date.parse(query.to)
            - Date.parse(query.from);

        expect(duration).toBe(
            7 * 24 * 60 * 60 * 1000
        );
    });

    it('should apply optional filters', () => {

        createComponent();

        component.filters.patchValue({

            source: 'ACCESS',

            tenantId,

            actorUserId: ownerId,

            action: 'SUPPORT_GRANT_REVOKED'
        });

        component.applyFilters();

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenLastCalledWith(

            expect.objectContaining({

                source: 'ACCESS',

                tenantId,

                actorUserId: ownerId,

                action: 'SUPPORT_GRANT_REVOKED',

                page: 0
            })
        );
    });

    it('should reject invalid tenant identifier', () => {

        createComponent();

        component.filters.controls.tenantId
            .setValue('invalid');

        component.applyFilters();

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenCalledTimes(1);

        expect(
            component.error()
        ).not.toBeNull();

        expect(
            component.events()
        ).toHaveLength(0);
    });

    it('should reject invalid action', () => {

        createComponent();

        component.filters.controls.action
            .setValue('LOGIN;DROP TABLE');

        component.applyFilters();

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenCalledTimes(1);

        expect(
            component.error()
        ).not.toBeNull();
    });

    it('should reject reversed period', () => {

        createComponent();

        component.filters.patchValue({

            from: '2026-12-15T10:00',

            to: '2026-12-01T10:00'
        });

        component.applyFilters();

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenCalledTimes(1);
    });

    it('should reject periods above ninety days', () => {

        createComponent();

        component.filters.patchValue({

            from: '2026-01-01T10:00',

            to: '2026-12-01T10:00'
        });

        component.applyFilters();

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenCalledTimes(1);
    });

    it('should reject missing dates', () => {

        createComponent();

        component.filters.controls.from
            .setValue('');

        component.applyFilters();

        expect(
            component.error()
        ).not.toBeNull();
    });

    it('should clear filters', () => {

        createComponent();

        component.filters.patchValue({

            source: 'ACCESS',

            tenantId,

            actorUserId: ownerId,

            action: 'SUPPORT_GRANT_REVOKED',

            size: 50
        });

        component.clearFilters();

        expect(
            component.filters.controls.tenantId.value
        ).toBe('');

        expect(
            component.filters.controls.source.value
        ).toBe('');

        expect(
            component.filters.controls.size.value
        ).toBe(20);
    });

    it('should navigate to the next page', () => {

        createComponent();

        expect(
            component.canNext()
        ).toBe(true);

        component.next();

        expect(
            component.page()?.page
        ).toBe(1);
    });

    it('should navigate to the previous page', () => {

        createComponent();

        component.next();

        component.previous();

        expect(
            component.page()?.page
        ).toBe(0);
    });

    it('should not navigate before the first page', () => {

        createComponent();

        component.previous();

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenCalledTimes(1);
    });

    it('should not navigate beyond the last page', () => {

        createComponent();

        component.next();

        component.next();

        expect(
            component.canNext()
        ).toBe(false);

        component.next();

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenCalledTimes(3);
    });

    it('should preserve applied filters during pagination', () => {

        createComponent();

        component.filters.controls.tenantId
            .setValue(tenantId);

        component.applyFilters();

        component.filters.controls.tenantId
            .setValue(ownerId);

        component.next();

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenLastCalledWith(

            expect.objectContaining({

                tenantId,

                page: 1
            })
        );
    });

    it('should reload the applied query', () => {

        createComponent();

        const original =
            monitoring.findAuditEvents
                .mock.calls[0][0];

        component.reload();

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenLastCalledWith(original);
    });

    it('should handle empty pages', () => {

        monitoring.findAuditEvents
            .mockReturnValue(of({

                content: [],

                page: 0,

                size: 20,

                totalElements: 0,

                totalPages: 0
            }));

        createComponent();

        expect(
            component.events()
        ).toHaveLength(0);

        expect(
            component.canNext()
        ).toBe(false);

        expect(
            component.canPrevious()
        ).toBe(false);
    });

    it.each([
        400,
        401,
        403,
        429,
        500
    ])(
        'should handle HTTP error %s',
        status => {

            monitoring.findAuditEvents
                .mockReturnValue(

                    throwError(() =>

                        new HttpErrorResponse({

                            status,

                            statusText: 'Error'
                        })
                    )
                );

            createComponent();

            expect(
                component.error()
            ).not.toBeNull();

            expect(
                component.events()
            ).toHaveLength(0);

            expect(
                component.loading()
            ).toBe(false);
        }
    );

    it('should handle empty observables', () => {

        monitoring.findAuditEvents
            .mockReturnValue(EMPTY);

        createComponent();

        expect(
            component.error()
        ).not.toBeNull();

        expect(
            component.loading()
        ).toBe(false);
    });

    it('should prevent concurrent queries', () => {

        const pending =
            new Subject<PlatformAuditPageResponse>();

        monitoring.findAuditEvents
            .mockReturnValue(pending);

        createComponent();

        component.applyFilters();

        component.reload();

        component.clearFilters();

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenCalledTimes(1);
    });

    it('should not query without platform session', () => {

        session.set(null);

        createComponent();

        expect(
            monitoring.findAuditEvents
        ).not.toHaveBeenCalled();

        expect(
            component.events()
        ).toHaveLength(0);
    });

    it('should clear audit data immediately after logout', () => {

        createComponent();

        expect(
            component.events()
        ).toHaveLength(20);

        session.set(null);

        expect(
            component.events()
        ).toHaveLength(0);

        expect(
            component.page()
        ).toBeNull();
    });

    it('should discard responses from obsolete sessions', () => {

        const pending =
            new Subject<PlatformAuditPageResponse>();

        monitoring.findAuditEvents
            .mockReturnValue(pending);

        createComponent();

        const query =
            monitoring.findAuditEvents
                .mock.calls[0][0];

        session.set(null);

        pending.next(
            createPage(query)
        );

        expect(
            component.events()
        ).toHaveLength(0);
    });

    it('should reset filters when platform session changes', () => {

        createComponent();

        component.filters.controls.tenantId
            .setValue(tenantId);

        session.set({

            userId: ownerId,

            generation: 2
        });

        fixture.detectChanges();

        expect(
            component.filters.controls.tenantId.value
        ).toBe('');

        expect(
            monitoring.findAuditEvents
        ).toHaveBeenCalledTimes(2);
    });

    it('should cancel pending request on destruction', () => {

        const pending =
            new Subject<PlatformAuditPageResponse>();

        monitoring.findAuditEvents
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

    it('shows authorized audit identities without UUID labels', () => {
        monitoring.findAuditEvents.mockImplementation((query: PlatformAuditQueryRequest) => {
            const page = createPage(query);
            return of({ ...page, content: page.content.map(event => ({ ...event,
                actorIdentity: { recordNumber: '3', name: 'Ana Oliveira' },
                tenantIdentity: { recordNumber: '5', name: 'Spa Homologação' }
            })) });
        });
        createComponent();
        const content = fixture.nativeElement.textContent;
        expect(content).toContain('000003 — Ana Oliveira');
        expect(content).toContain('000005 — Spa Homologação');
        expect(content).not.toContain(ownerId);
        expect(content).not.toContain(tenantId);
    });

    it('should render audit event rows', () => {

        createComponent();

        const element: HTMLElement =
            fixture.nativeElement;

        expect(

            element.querySelectorAll(
                'tbody tr'
            )

        ).toHaveLength(20);
    });
});
