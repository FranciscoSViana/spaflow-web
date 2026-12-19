import { RouterModule, provideRouter } from '@angular/router';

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
    AuthService
} from '../../../../../core/auth/services/auth';

import {
    TenantPermissionService
} from '../../../../../core/auth/services/tenant-permission.service';

import {
    TENANT_PERMISSIONS
} from '../../../../../core/auth/constants/tenant-permissions.constants';

import {
    AvailabilityContextService
} from '../../../availability/services/availability-context.service';

import {
    Booking
} from '../../models/booking.model';

import {
    BookingService
} from '../../services/booking.service';

import {
    BookingPartyLookupService
} from '../../services/booking-party-lookup.service';

import {
    BookingListComponent
} from './booking-list.component';

describe('BookingListComponent', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const customerId =
        '33333333-3333-4333-8333-333333333333';

    const professionalId =
        '44444444-4444-4444-8444-444444444444';

    const booking: Booking = {

        id: '55555555-5555-4555-8555-555555555555',

        tenantId,

        customerId,
        recordNumber: '10',
        customerRecordNumber: '17',
        professionalRecordNumber: '21',

        professionalId,

        serviceId:
            '66666666-6666-4666-8666-666666666666',

        start: '2030-01-10T12:00:00Z',

        end: '2030-01-10T13:00:00Z',

        occupiedStart: '2030-01-10T12:00:00Z',

        occupiedEnd: '2030-01-10T13:00:00Z',

        status: 'CONFIRMED',

        serviceNameSnapshot: 'Massagem Relaxante',

        durationMinutesSnapshot: 60,

        bufferBeforeMinutesSnapshot: 0,

        bufferAfterMinutesSnapshot: 0,

        priceSnapshot: 180,

        customerMessage: null,

        expiresAt: null,

        createdAt: '2030-01-01T12:00:00Z',

        updatedAt: '2030-01-01T12:00:00Z',

        scheduleRevision: 0
    };

    const allPermissions: readonly string[] = [

        TENANT_PERMISSIONS.BOOKINGS_READ,

        TENANT_PERMISSIONS.AVAILABILITY_READ,

        TENANT_PERMISSIONS.CUSTOMERS_READ,

        TENANT_PERMISSIONS.PROFESSIONALS_READ
    ];

    const granted =
        signal<readonly string[]>(allPermissions);

    const ready = signal(true);

    const generation = signal(1);

    const list = vi.fn();

    const getContext = vi.fn();

    const getName = vi.fn();

    let fixture:
        ComponentFixture<BookingListComponent>;

    let component: BookingListComponent;

    beforeEach(async () => {

        granted.set(allPermissions);

        ready.set(true);

        generation.set(1);

        list.mockReset();

        getContext.mockReset();

        getName.mockReset();

        list.mockReturnValue(of([booking]));

        getContext.mockReturnValue(of({

            tenantId,

            timezone: 'America/Sao_Paulo'
        }));

        getName.mockImplementation(
            (kind: string) => of(

                kind === 'customer'

                    ? 'Cliente Homologacao'

                    : 'Ana Oliveira'
            )
        );

        await TestBed.configureTestingModule({

            declarations: [
                BookingListComponent
            ],

            imports: [
                CommonModule,
                ReactiveFormsModule,
                RouterModule
            ],

            providers: [
                provideRouter([]),

                {

                    provide: AuthService,

                    useValue: {

                        user: () => ({

                            tenantId,

                            userId,

                            context: 'TENANT',

                            role: 'TENANT_OWNER'
                        }),

                        busy: () => false,

                        generation: () => generation(),

                        isAuthenticated: () => true
                    }
                },

                {

                    provide: TenantPermissionService,

                    useValue: {

                        ready: () => ready(),

                        hasAllPermissions:
                            (permissions: readonly string[]) =>

                                permissions.every(
                                    permission =>
                                        granted().includes(permission)
                                )
                    }
                },

                {

                    provide: BookingService,

                    useValue: {
                        list
                    }
                },

                {

                    provide: AvailabilityContextService,

                    useValue: {
                        get: getContext
                    }
                },

                {

                    provide: BookingPartyLookupService,

                    useValue: {
                        getName
                    }
                }
            ]

        }).compileComponents();

        fixture = TestBed.createComponent(
            BookingListComponent
        );

        component = fixture.componentInstance;
    });

    function initialize(): void {

        fixture.detectChanges();
    }

    const creationPermissions = [
        TENANT_PERMISSIONS.BOOKINGS_READ,
        TENANT_PERMISSIONS.BOOKINGS_CREATE,
        TENANT_PERMISSIONS.CUSTOMERS_READ,
        TENANT_PERMISSIONS.SERVICES_READ,
        TENANT_PERMISSIONS.PROFESSIONALS_READ,
        TENANT_PERMISSIONS.AVAILABILITY_READ
    ];

    it('exposes the creation link only with all required permissions', () => {

        granted.set(creationPermissions);

        initialize();

        expect(component.canCreate()).toBe(true);

        const link = fixture.nativeElement.querySelector(
            '[data-testid="booking-create-link"]'
        );

        expect(link).not.toBeNull();

        expect(link.getAttribute('href'))
            .toBe('/admin/bookings/new');
    });

    it.each(creationPermissions)(
        'hides creation when permission %s is missing',
        permission => {

            granted.set(
                creationPermissions.filter(
                    value => value !== permission
                )
            );

            initialize();

            expect(component.canCreate()).toBe(false);

            expect(
                fixture.nativeElement.querySelector(
                    '[data-testid="booking-create-link"]'
                )
            ).toBeNull();
        }
    );

    it('hides creation when effective permissions become unavailable', () => {

        granted.set(creationPermissions);

        initialize();

        expect(component.canCreate()).toBe(true);

        ready.set(false);

        fixture.detectChanges();

        expect(component.canCreate()).toBe(false);

        expect(
            fixture.nativeElement.querySelector(
                '[data-testid="booking-create-link"]'
            )
        ).toBeNull();
    });

    it('hides creation after an authentication generation change', () => {

        granted.set(creationPermissions);

        initialize();

        expect(component.canCreate()).toBe(true);

        generation.set(2);

        fixture.detectChanges();

        expect(component.canCreate()).toBe(false);

        expect(
            fixture.nativeElement.querySelector(
                '[data-testid="booking-create-link"]'
            )
        ).toBeNull();
    });

    it('creates the administrative booking list', () => {

        initialize();

        expect(component).toBeTruthy();
    });

    it('loads establishment timezone and bookings', () => {

        initialize();

        expect(component.timezone()).toBe(
            'America/Sao_Paulo'
        );

        expect(getContext).toHaveBeenCalledOnce();

        expect(list).toHaveBeenCalledOnce();

        expect(
            component.bookings()
        ).toEqual([booking]);
    });

    it('renders the historical service name', () => {

        initialize();

        expect(
            fixture.nativeElement.textContent
        ).toContain('Massagem Relaxante');

        expect(fixture.nativeElement.querySelector('a.party-link')?.getAttribute('href'))
            .toBe('/admin/bookings/' + booking.id);
    });

    it('renders authorized customer and professional names', () => {

        initialize();

        expect(
            component.partyLabel(
                'customer',
                customerId
            )
        ).toBe('Cliente Homologacao');

        expect(
            component.partyLabel(
                'professional',
                professionalId
            )
        ).toBe('Ana Oliveira');
    });

    it('does not query without booking read permission', () => {

        granted.set([]);

        initialize();

        expect(list).not.toHaveBeenCalled();

        expect(getContext).not.toHaveBeenCalled();

        expect(getName).not.toHaveBeenCalled();
    });

    it('does not query before permissions are ready', () => {

        ready.set(false);

        initialize();

        expect(list).not.toHaveBeenCalled();
    });

    it('loads after permissions become ready', () => {

        ready.set(false);

        initialize();

        ready.set(true);

        fixture.detectChanges();

        expect(list).toHaveBeenCalledOnce();
    });

    it('uses explicit UTC without availability read', () => {

        granted.set([
            TENANT_PERMISSIONS.BOOKINGS_READ
        ]);

        initialize();

        expect(
            component.timezone()
        ).toBe('UTC');

        expect(getContext).not.toHaveBeenCalled();

        expect(list).toHaveBeenCalledOnce();
    });

    it('does not request names without complementary permissions', () => {

        granted.set([
            TENANT_PERMISSIONS.BOOKINGS_READ
        ]);

        initialize();

        expect(getName).not.toHaveBeenCalled();

        expect(
            component.partyLabel(
                'customer',
                customerId
            )
        ).toBe('Consulta restrita');
    });

    it('does not hide bookings when name resolution fails', () => {

        getName.mockReturnValue(
            throwError(() => new Error('Unavailable'))
        );

        initialize();

        expect(component.bookings()).toEqual([
            booking
        ]);

        expect(
            component.partyLabel(
                'professional',
                professionalId
            )
        ).toBe('000021');
    });

    it('does not silently replace a failed authorized timezone request', () => {

        getContext.mockReturnValue(
            throwError(() => new Error('Unavailable'))
        );

        initialize();

        expect(component.timezone()).toBeNull();

        expect(component.contextError()).not.toBeNull();

        expect(list).not.toHaveBeenCalled();
    });

    it('rejects a timezone context belonging to another tenant', () => {

        getContext.mockReturnValue(of({

            tenantId: userId,

            timezone: 'America/Sao_Paulo'
        }));

        initialize();

        expect(component.contextError()).not.toBeNull();

        expect(list).not.toHaveBeenCalled();
    });

    it('submits a status filter', () => {

        initialize();

        component.filters.controls.status.setValue(
            'CONFIRMED'
        );

        component.search();

        expect(list).toHaveBeenLastCalledWith(
            expect.objectContaining({

                status: 'CONFIRMED'
            })
        );
    });

    it('rejects an inverted date range before HTTP', () => {

        initialize();

        list.mockClear();

        component.filters.patchValue({

            fromDate: '2030-02-01',

            toDate: '2030-01-01'
        });

        component.search();

        expect(component.error()).not.toBeNull();

        expect(list).not.toHaveBeenCalled();
    });

    it('filters by the selected customer record number', () => {

        initialize();

        component.filterBy(
            'customer',
            customerId
        );

        expect(list).toHaveBeenLastCalledWith(
            expect.objectContaining({

                customerRecordNumber: '17'
            })
        );
    });

    it('calculates summary counts for the returned bookings', () => {

        initialize();

        expect(component.summary()).toEqual({

            total: 1,

            confirmed: 1,

            pending: 0,

            completed: 0
        });
    });

    it('paginates locally without repeating the booking request', () => {

        const bookings: Booking[] =
            Array.from(
                { length: 11 },
                (_, index) => ({

                    ...booking,

                    id:
                        '77777777-7777-4777-8777-'
                        + String(index + 1).padStart(12, '0')
                })
            );

        list.mockReturnValue(of(bookings));

        initialize();

        expect(
            component.visibleBookings()
        ).toHaveLength(10);

        expect(component.pageCount()).toBe(2);

        component.goToPage(2);

        expect(
            component.visibleBookings()
        ).toHaveLength(1);

        expect(list).toHaveBeenCalledOnce();
    });

    it('deduplicates identification requests on the visible page', () => {

        list.mockReturnValue(of([

            booking,

            {
                ...booking,
                id: userId
            }
        ]));

        initialize();

        expect(getName).toHaveBeenCalledTimes(2);
    });

    it('handles empty responses', () => {

        list.mockReturnValue(of([]));

        initialize();

        expect(component.loaded()).toBe(true);

        expect(component.bookings()).toEqual([]);
    });

    it('handles HTTP 403 without exposing the backend response', () => {

        list.mockReturnValue(
            throwError(() => new HttpErrorResponse({

                status: 403,

                error: {
                    message: 'private backend information'
                }
            }))
        );

        initialize();

        expect(component.error()).toContain(
            'permissão'
        );

        expect(component.error()).not.toContain(
            'private backend information'
        );

        expect(component.bookings()).toEqual([]);
    });

    it('rejects bookings belonging to another tenant', () => {

        list.mockReturnValue(of([{

            ...booking,

            tenantId: userId
        }]));

        initialize();

        expect(component.bookings()).toEqual([]);

        expect(component.error()).not.toBeNull();
    });

    it('discards a pending list after a session change', () => {

        const response =
            new Subject<readonly Booking[]>();

        list.mockReturnValue(response);

        initialize();

        generation.set(2);

        response.next([booking]);

        fixture.detectChanges();

        expect(component.bookings()).toEqual([]);

        expect(component.canRead()).toBe(false);
    });

    it('hides already loaded bookings when permission is revoked', () => {

        initialize();

        expect(component.bookings()).toEqual([booking]);

        granted.set([]);

        expect(component.bookings()).toEqual([]);

        fixture.detectChanges();

        expect(component.canRead()).toBe(false);
    });

    it('immediately hides previously resolved unauthorized names', () => {

        initialize();

        granted.set([
            TENANT_PERMISSIONS.BOOKINGS_READ,
            TENANT_PERMISSIONS.AVAILABILITY_READ
        ]);

        expect(
            component.partyLabel(
                'customer',
                customerId
            )
        ).toBe('Consulta restrita');
    });

    it('cancels pending list requests on destruction', () => {

        const response =
            new Subject<readonly Booking[]>();

        list.mockReturnValue(response);

        initialize();

        expect(response.observed).toBe(true);

        fixture.destroy();

        expect(response.observed).toBe(false);
    });
});
