import {
    AvailableSlotsService
} from '../../../availability/services/available-slots.service';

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
    ActivatedRoute,
    Router,
    RouterModule,
    convertToParamMap,
    provideRouter
} from '@angular/router';

import {
    BehaviorSubject,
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
    tenantPermissionGuard
} from '../../../../../core/auth/guards/tenant-permission.guard';

import {
    tenantPermissionData
} from '../../../../../core/auth/policies/tenant-route-permission.policy';

import {
    AvailabilityContextService
} from '../../../availability/services/availability-context.service';

import {
    BOOKING_STATUSES
} from '../../models/booking-status.model';

import {
    Booking
} from '../../models/booking.model';

import {
    BookingStatusHistory
} from '../../models/booking-status-history.model';

import {
    BookingService
} from '../../services/booking.service';

import {
    BookingPartyLookupService
} from '../../services/booking-party-lookup.service';

import {
    BookingStatusHistoryComponent
} from '../booking-status-history/booking-status-history.component';

import {
    BookingListComponent
} from '../booking-list/booking-list.component';

import {
    BOOKINGS_ROUTES
} from '../../bookings-routing.module';

import {
    BookingDetailsComponent
} from './booking-details.component';

describe('BookingDetailsComponent', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const customerId =
        '33333333-3333-4333-8333-333333333333';

    const professionalId =
        '44444444-4444-4444-8444-444444444444';

    const id =
        '55555555-5555-4555-8555-555555555555';

    const secondId =
        '66666666-6666-4666-8666-666666666666';

    const booking: Booking = {

        id,

        tenantId,

        customerId,

        professionalId,

        serviceId: secondId,

        start: '2030-01-10T12:00:00Z',

        end: '2030-01-10T13:00:00Z',

        occupiedStart: '2030-01-10T11:50:00Z',

        occupiedEnd: '2030-01-10T13:10:00Z',

        status: 'CONFIRMED',

        serviceNameSnapshot: 'Massagem Relaxante',

        durationMinutesSnapshot: 60,

        bufferBeforeMinutesSnapshot: 10,

        bufferAfterMinutesSnapshot: 10,

        priceSnapshot: 180,

        customerMessage: 'Mensagem de homologação',

        expiresAt: null,

        createdAt: '2030-01-01T12:00:00Z',

        updatedAt: '2030-01-01T12:05:00Z',

        scheduleRevision: 2
    };

    const event: BookingStatusHistory = {

        id: secondId,

        tenantId,

        bookingId: id,

        previousStatus: 'PENDING_CONFIRMATION',

        newStatus: 'CONFIRMED',

        actorType: 'ADMIN_USER',

        changedBy: userId,

        actorCustomerId: null,

        changedAt: '2030-01-01T12:05:00Z',

        reason: null
    };

    const allPermissions = [

        TENANT_PERMISSIONS.BOOKINGS_READ,

        TENANT_PERMISSIONS.CUSTOMERS_READ,

        TENANT_PERMISSIONS.PROFESSIONALS_READ,

        TENANT_PERMISSIONS.AVAILABILITY_READ
    ];

    const granted = signal<readonly string[]>(allPermissions);

    const generation = signal(1);

    const ready = signal(true);

    const confirmBooking = vi.fn();

    const cancelBooking = vi.fn();

    const completeBooking = vi.fn();

    const markNoShow = vi.fn();

    const rescheduleBooking = vi.fn();

    const slotsList = vi.fn();

    const get = vi.fn();

    const history = vi.fn();
    const reschedules = vi.fn();

    const getContext = vi.fn();

    const getName = vi.fn();

    const params = new BehaviorSubject(
        convertToParamMap({ id })
    );

    let fixture:
        ComponentFixture<BookingDetailsComponent>;

    let component: BookingDetailsComponent;

    beforeEach(async () => {

        params.next(convertToParamMap({ id }));

        granted.set(allPermissions);

        generation.set(1);

        ready.set(true);

        confirmBooking.mockReset();

        cancelBooking.mockReset();

        completeBooking.mockReset();

        markNoShow.mockReset();

        rescheduleBooking.mockReset();

        slotsList.mockReset();

        confirmBooking.mockReturnValue(
            of({
                ...booking,
                status: 'CONFIRMED'
            })
        );

        cancelBooking.mockReturnValue(
            of({
                ...booking,
                status: 'CANCELLED'
            })
        );

        completeBooking.mockReturnValue(
            of({
                ...booking,
                status: 'COMPLETED'
            })
        );

        markNoShow.mockReturnValue(
            of({
                ...booking,
                status: 'NO_SHOW'
            })
        );

        slotsList.mockReturnValue(
            of([])
        );

        get.mockReset();

        history.mockReset();
        reschedules.mockReset();
        reschedules.mockReturnValue(of([]));

        getContext.mockReset();

        getName.mockReset();

        get.mockReturnValue(of(booking));

        history.mockReturnValue(of([event]));

        getContext.mockReturnValue(of({

            tenantId,

            timezone: 'America/Sao_Paulo'
        }));

        getName.mockImplementation(
            (kind: string) => of(

                kind === 'customer'
                    ? 'Maria Oliveira'
                    : 'Ana Oliveira'
            )
        );

        await TestBed.configureTestingModule({

            declarations: [

                BookingDetailsComponent,

                BookingStatusHistoryComponent
            ],

            imports: [
                RouterModule
            ],

            providers: [

                provideRouter([]),

                {

                    provide: ActivatedRoute,

                    useFactory: (router: Router) => ({

                        paramMap: params.asObservable(),

                        snapshot: router.routerState.root.snapshot
                    }),

                    deps: [Router]
                },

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
                        get,
                        history,
                        reschedules,

                        confirm: confirmBooking,

                        cancel: cancelBooking,

                        complete: completeBooking,

                        markNoShow,

                        reschedule: rescheduleBooking
                    }
                },

                {
                    provide: AvailableSlotsService,
                    useValue: {
                        list: slotsList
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
            BookingDetailsComponent
        );

        component = fixture.componentInstance;
    });

    function initialize(): void {

        fixture.detectChanges();
    }

    function grantManagement(): void {

        granted.set([
            ...allPermissions,

            TENANT_PERMISSIONS.BOOKINGS_MANAGE
        ]);
    }

    function futureBooking(): Booking {

        const start = Date.now() + 48 * 60 * 60_000;

        return {

            ...booking,

            start: new Date(start).toISOString(),

            end: new Date(
                start + 60 * 60_000
            ).toISOString(),

            occupiedStart: new Date(
                start - 10 * 60_000
            ).toISOString(),

            occupiedEnd: new Date(
                start + 70 * 60_000
            ).toISOString()
        };
    }

    it('hides management from a read-only user', () => {

        initialize();

        expect(component.managementActions())
            .toEqual([]);

        component.beginManagement('cancel');

        component.submitManagement();

        expect(cancelBooking).not.toHaveBeenCalled();
    });

    it('allows cancellation with effective management permission', () => {

        grantManagement();

        get.mockReturnValue(of(futureBooking()));

        initialize();

        expect(component.managementActions())
            .toContain('cancel');

        component.beginManagement('cancel');

        component.submitManagement();

        expect(cancelBooking).toHaveBeenCalledWith(
            id,
            {
                overrideRequested: false,
                overrideReason: null
            }
        );
    });

    it('refreshes booking details and history after mutation', () => {

        grantManagement();

        const future = futureBooking();

        get.mockReturnValueOnce(
            of(future)
        ).mockReturnValue(
            of({
                ...future,
                status: 'CANCELLED'
            })
        );

        initialize();

        component.beginManagement('cancel');

        component.submitManagement();

        fixture.detectChanges();

        expect(get).toHaveBeenCalledTimes(2);

        expect(history).toHaveBeenCalledTimes(2);

        expect(
            component.view()?.booking?.status
        ).toBe('CANCELLED');
    });

    it('blocks concurrent duplicate mutations', () => {

        grantManagement();

        const future = futureBooking();

        get.mockReturnValue(of(future));

        const response = new Subject<Booking>();

        cancelBooking.mockReturnValue(response);

        initialize();

        component.beginManagement('cancel');

        component.submitManagement();

        component.submitManagement();

        expect(cancelBooking).toHaveBeenCalledTimes(1);

        expect(component.managementBusy()).toBe(true);

        response.next({
            ...future,
            status: 'CANCELLED'
        });

        response.complete();

        expect(component.managementBusy()).toBe(false);
    });

    it('does not mutate after permission revocation', () => {

        grantManagement();

        get.mockReturnValue(of(futureBooking()));

        initialize();

        component.beginManagement('cancel');

        granted.set(allPermissions);

        fixture.detectChanges();

        component.submitManagement();

        expect(cancelBooking).not.toHaveBeenCalled();
    });

    it('does not mutate after session generation changes', () => {

        grantManagement();

        get.mockReturnValue(of(futureBooking()));

        initialize();

        component.beginManagement('cancel');

        generation.set(2);

        fixture.detectChanges();

        component.submitManagement();

        expect(cancelBooking).not.toHaveBeenCalled();
    });

    it('does not submit a draft belonging to the previous route', () => {

        grantManagement();

        get.mockReturnValue(of(futureBooking()));

        initialize();

        component.beginManagement('cancel');

        params.next(
            convertToParamMap({
                id: secondId
            })
        );

        component.submitManagement();

        expect(cancelBooking).not.toHaveBeenCalled();
    });

    it('does not enable an unauthorized administrative override', () => {

        grantManagement();

        get.mockReturnValue(of(futureBooking()));

        initialize();

        component.beginManagement('cancel');

        component.setManagementOverride(true);

        expect(
            component.activeManagementDraft()?.overrideRequested
        ).toBe(false);
    });

    it('requires an override justification before mutation', () => {

        granted.set([

            ...allPermissions,

            TENANT_PERMISSIONS.BOOKINGS_MANAGE,

            TENANT_PERMISSIONS.BOOKINGS_POLICY_OVERRIDE
        ]);

        get.mockReturnValue(of(futureBooking()));

        initialize();

        component.beginManagement('cancel');

        component.setManagementOverride(true);

        component.submitManagement();

        expect(cancelBooking).not.toHaveBeenCalled();

        expect(
            component.activeManagementDraft()?.error
        ).toContain('justificativa');
    });

    it('sends the authorized override and its justification', () => {

        granted.set([

            ...allPermissions,

            TENANT_PERMISSIONS.BOOKINGS_MANAGE,

            TENANT_PERMISSIONS.BOOKINGS_POLICY_OVERRIDE
        ]);

        get.mockReturnValue(of(futureBooking()));

        initialize();

        component.beginManagement('cancel');

        component.setManagementOverride(true);

        component.changeManagementOverrideReason(
            'Exceção autorizada pela administração.'
        );

        component.submitManagement();

        expect(cancelBooking).toHaveBeenCalledWith(
            id,
            {
                overrideRequested: true,

                overrideReason:
                    'Exceção autorizada pela administração.'
            }
        );
    });

    it('refreshes after a conflict without replaying the mutation', () => {

        grantManagement();

        get.mockReturnValue(of(futureBooking()));

        cancelBooking.mockReturnValue(
            throwError(() => new HttpErrorResponse({
                status: 409
            }))
        );

        initialize();

        component.beginManagement('cancel');

        component.submitManagement();

        fixture.detectChanges();

        expect(cancelBooking).toHaveBeenCalledTimes(1);

        expect(get).toHaveBeenCalledTimes(2);

        expect(
            component.visibleManagementFeedback()?.success
        ).toBe(false);
    });

    it('does not reschedule without availability access', () => {

        granted.set([
            TENANT_PERMISSIONS.BOOKINGS_READ,

            TENANT_PERMISSIONS.BOOKINGS_MANAGE
        ]);

        get.mockReturnValue(of(futureBooking()));

        initialize();

        expect(component.managementActions())
            .not.toContain('reschedule');

        component.beginManagement('reschedule');

        component.loadManagementSlots();

        expect(slotsList).not.toHaveBeenCalled();
    });

    it('queries rescheduling slots using the historical booking configuration', () => {

        grantManagement();

        get.mockReturnValue(of(futureBooking()));

        const future = new Date(
            Date.now() + 72 * 60 * 60_000
        );

        const date = future.toISOString().slice(0, 10);

        initialize();

        component.beginManagement('reschedule');

        component.changeManagementDate(date);

        component.loadManagementSlots();

        expect(slotsList).toHaveBeenCalledWith({

            professionalId,

            date,

            durationMinutes: 60,

            bufferBeforeMinutes: 10,

            bufferAfterMinutes: 10
        });
    });

    it('does not reschedule without a selected slot', () => {

        grantManagement();

        get.mockReturnValue(of(futureBooking()));

        initialize();

        component.beginManagement('reschedule');

        component.submitManagement();

        expect(rescheduleBooking).not.toHaveBeenCalled();
    });

    it('does not accept an arbitrary unlisted slot', () => {

        grantManagement();

        get.mockReturnValue(of(futureBooking()));

        initialize();

        component.beginManagement('reschedule');

        component.selectManagementSlot(
            '2035-01-01T12:00:00Z'
        );

        component.submitManagement();

        expect(rescheduleBooking).not.toHaveBeenCalled();
    });

    it('confirms a pending booking through the management service', () => {

        grantManagement();

        get.mockReturnValue(
            of({

                ...futureBooking(),

                status: 'PENDING_CONFIRMATION',

                expiresAt: new Date(
                    Date.now() + 60_000
                ).toISOString()
            })
        );

        initialize();

        component.beginManagement('confirm');

        component.submitManagement();

        expect(confirmBooking).toHaveBeenCalledWith(id);
    });

    it('completes a confirmed booking after its end', () => {

        grantManagement();

        const end = Date.now() - 60_000;

        get.mockReturnValue(
            of({
                ...booking,

                start: new Date(
                    end - 60 * 60_000
                ).toISOString(),

                end: new Date(end).toISOString()
            })
        );

        initialize();

        component.beginManagement('complete');

        component.submitManagement();

        expect(completeBooking).toHaveBeenCalledWith(id);
    });

    it('marks a confirmed booking as no-show after its grace period', () => {

        grantManagement();

        const start = Date.now() - 20 * 60_000;

        get.mockReturnValue(
            of({

                ...booking,

                start: new Date(start).toISOString(),

                end: new Date(
                    start + 60 * 60_000
                ).toISOString()
            })
        );

        initialize();

        component.beginManagement('no-show');

        component.submitManagement();

        expect(markNoShow).toHaveBeenCalledWith(id);
    });

    it('submits the selected reschedule slot and refreshes history', () => {

        grantManagement();

        const future = futureBooking();
        const date = new Date(
            Date.now() + 5 * 24 * 60 * 60_000
        ).toISOString().slice(0, 10);

        const start = date + 'T12:00:00Z';
        const end = date + 'T13:00:00Z';

        const changed: Booking = {
            ...future,
            start,
            end,
            occupiedStart: date + 'T11:50:00Z',
            occupiedEnd: date + 'T13:10:00Z',
            scheduleRevision: future.scheduleRevision + 1
        };

        get.mockReturnValueOnce(of(future))
            .mockReturnValue(of(changed));

        slotsList.mockReturnValue(of([{ start, end }]));
        rescheduleBooking.mockReturnValue(of(changed));

        initialize();

        component.beginManagement('reschedule');
        component.changeManagementDate(date);
        component.loadManagementSlots();
        component.selectManagementSlot(start);
        component.changeManagementReason('Ajuste de agenda');
        component.submitManagement();

        fixture.detectChanges();

        expect(rescheduleBooking).toHaveBeenCalledTimes(1);

        expect(rescheduleBooking).toHaveBeenCalledWith(id, {
            start,
            reason: 'Ajuste de agenda',
            overrideRequested: false,
            overrideReason: null
        });

        expect(history).toHaveBeenCalledTimes(2);
        expect(component.view()?.booking?.start).toBe(start);
        expect(component.view()?.booking?.priceSnapshot)
            .toBe(future.priceSnapshot);
    });

    it('loads details using the route identifier', () => {

        initialize();

        expect(get).toHaveBeenCalledOnce();

        expect(get).toHaveBeenCalledWith(id);

        expect(component.view()?.booking)
            .toEqual(booking);
    });

    it('loads the related status history', () => {

        initialize();

        expect(history).toHaveBeenCalledWith(id);

        expect(component.view()?.history)
            .toEqual([event]);
    });

    it('displays the reschedule history with its authorized responsible person', () => {
        reschedules.mockReturnValue(of([{
            id, bookingId: id,
            previousStart: '2030-01-10T12:00:00Z', previousEnd: '2030-01-10T13:00:00Z',
            newStart: '2030-01-10T14:00:00Z', newEnd: '2030-01-10T15:00:00Z',
            changedAt: '2030-01-10T11:00:00Z', changedBy: id,
            reason: 'Ajuste de agenda', actorType: 'ADMIN_USER', actorCustomerId: null,
            bookingRecordNumber: '7', actorIdentity: { recordNumber: '5', name: 'Ana Oliveira' }
        }]));
        initialize();
        expect(reschedules).toHaveBeenCalledWith(id);
        expect(component.view()?.reschedules).toHaveLength(1);
        expect(fixture.nativeElement.textContent).toContain('000005 — Ana Oliveira');
        expect(fixture.nativeElement.textContent).toContain('Ajuste de agenda');
    });

    it('renders historical service information', () => {

        initialize();

        expect(fixture.nativeElement.textContent)
            .toContain('Massagem Relaxante');

        expect(fixture.nativeElement.textContent)
            .toMatch(/R\$\s*180,00/);

        expect(fixture.nativeElement.textContent)
            .toContain('Mensagem de homologação');
    });

    it('resolves authorized names', () => {

        initialize();

        expect(component.view()?.customerName)
            .toBe('Maria Oliveira');

        expect(component.view()?.professionalName)
            .toBe('Ana Oliveira');
    });

    it('loads tenant timezone', () => {

        initialize();

        expect(component.view()?.timezone)
            .toBe('America/Sao_Paulo');

        expect(component.view()?.timezoneNotice)
            .toBeNull();
    });

    it('does not query without booking read permission', () => {

        granted.set([]);

        initialize();

        expect(get).not.toHaveBeenCalled();

        expect(history).not.toHaveBeenCalled();

        expect(getContext).not.toHaveBeenCalled();

        expect(getName).not.toHaveBeenCalled();
    });

    it('does not query while permissions are unavailable', () => {

        ready.set(false);

        initialize();

        expect(get).not.toHaveBeenCalled();

        expect(component.view()).toBeNull();
    });

    it('loads after permissions become ready', () => {

        ready.set(false);

        initialize();

        ready.set(true);

        fixture.detectChanges();

        expect(get).toHaveBeenCalledOnce();
    });

    it('rejects invalid route identifiers', () => {

        params.next(
            convertToParamMap({ id: 'invalid' })
        );

        initialize();

        expect(get).not.toHaveBeenCalled();

        expect(component.view()?.error)
            .toContain('Identificador');
    });

    it('uses explicit UTC without availability permission', () => {

        granted.set([
            TENANT_PERMISSIONS.BOOKINGS_READ
        ]);

        initialize();

        expect(component.view()?.timezone)
            .toBe('UTC');

        expect(component.view()?.timezoneNotice)
            .toContain('UTC');

        expect(getContext).not.toHaveBeenCalled();
    });

    it('does not resolve names without complementary permissions', () => {

        granted.set([
            TENANT_PERMISSIONS.BOOKINGS_READ
        ]);

        initialize();

        expect(getName).not.toHaveBeenCalled();

        expect(component.view()?.customerName)
            .toBeNull();

        expect(fixture.nativeElement.textContent)
            .not.toContain(customerId);
    });

    it('preserves booking details when name resolution fails', () => {

        getName.mockReturnValue(
            throwError(() => new Error('Unavailable'))
        );

        initialize();

        expect(component.view()?.booking)
            .toEqual(booking);

        expect(component.view()?.customerName)
            .toBeNull();
    });

    it('preserves details and explicitly labels timezone failure', () => {

        getContext.mockReturnValue(
            throwError(() => new Error('Unavailable'))
        );

        initialize();

        expect(component.view()?.booking)
            .toEqual(booking);

        expect(component.view()?.timezone)
            .toBe('UTC');

        expect(component.view()?.timezoneNotice)
            .toContain('indisponível');
    });

    it('rejects timezone context from another tenant', () => {

        getContext.mockReturnValue(of({

            tenantId: userId,

            timezone: 'America/New_York'
        }));

        initialize();

        expect(component.view()?.timezone)
            .toBe('UTC');

        expect(component.view()?.timezoneNotice)
            .not.toBeNull();
    });

    it('preserves details when history fails', () => {

        history.mockReturnValue(
            throwError(() => new Error('Private response'))
        );

        initialize();

        expect(component.view()?.booking)
            .toEqual(booking);

        expect(component.view()?.historyError)
            .not.toBeNull();

        expect(component.view()?.historyError)
            .not.toContain('Private response');
    });

    it('does not request history after a 404', () => {

        get.mockReturnValue(
            throwError(
                () => new HttpErrorResponse({
                    status: 404
                })
            )
        );

        initialize();

        expect(component.view()?.booking)
            .toBeNull();

        expect(component.view()?.error)
            .toContain('não localizado');

        expect(history).not.toHaveBeenCalled();
    });

    it('rejects a booking from another tenant', () => {

        get.mockReturnValue(of({

            ...booking,

            tenantId: userId
        }));

        initialize();

        expect(component.view()?.booking)
            .toBeNull();

        expect(history).not.toHaveBeenCalled();
    });

    it('rejects a different booking identifier', () => {

        get.mockReturnValue(of({

            ...booking,

            id: secondId
        }));

        initialize();

        expect(component.view()?.booking)
            .toBeNull();

        expect(history).not.toHaveBeenCalled();
    });

    it('rejects history from a different booking', () => {

        history.mockReturnValue(of([{

            ...event,

            bookingId: userId
        }]));

        initialize();

        expect(component.view()?.booking)
            .toEqual(booking);

        expect(component.view()?.history)
            .toEqual([]);

        expect(component.view()?.historyError)
            .not.toBeNull();
    });

    it('hides the previous booking immediately on route change', () => {

        initialize();

        params.next(
            convertToParamMap({ id: secondId })
        );

        expect(component.view()).toBeNull();

        get.mockReturnValue(of({

            ...booking,

            id: secondId
        }));

        history.mockReturnValue(of([]));

        fixture.detectChanges();

        expect(get).toHaveBeenLastCalledWith(secondId);

        expect(component.view()?.booking?.id)
            .toBe(secondId);
    });

    it('discards a late response from the previous route', () => {

        const response = new Subject<Booking>();

        get.mockReturnValue(response);

        initialize();

        params.next(
            convertToParamMap({ id: secondId })
        );

        response.next(booking);

        expect(component.view()).toBeNull();

        get.mockReturnValue(of({

            ...booking,

            id: secondId
        }));

        history.mockReturnValue(of([]));

        fixture.detectChanges();

        expect(component.view()?.booking?.id)
            .toBe(secondId);

        expect(response.observed).toBe(false);
    });

    it('hides detailed information after session generation changes', () => {

        initialize();

        generation.set(2);

        expect(component.view()).toBeNull();

        fixture.detectChanges();

        expect(component.canRead()).toBe(false);
    });

    it('rejects a pending response after permission revocation', () => {

        const response = new Subject<Booking>();

        get.mockReturnValue(response);

        initialize();

        granted.set([]);

        response.next(booking);

        expect(component.view()).toBeNull();

        fixture.detectChanges();

        expect(history).not.toHaveBeenCalled();
    });

    it('clears complementary details after permission revocation', () => {

        initialize();

        granted.set([
            TENANT_PERMISSIONS.BOOKINGS_READ
        ]);

        expect(component.view()).toBeNull();

        fixture.detectChanges();

        expect(component.view()?.customerName)
            .toBeNull();

        expect(component.view()?.timezone)
            .toBe('UTC');
    });

    it('reloads details and status history explicitly', () => {

        initialize();

        component.reload();

        fixture.detectChanges();

        expect(get).toHaveBeenCalledTimes(2);

        expect(history).toHaveBeenCalledTimes(2);
    });

    it('cancels pending requests when destroyed', () => {

        const response =
            new Subject<readonly BookingStatusHistory[]>();

        history.mockReturnValue(response);

        initialize();

        expect(response.observed).toBe(true);

        fixture.destroy();

        expect(response.observed).toBe(false);
    });

    it.each(BOOKING_STATUSES)(
        'renders the current status %s',
        status => {

            get.mockReturnValue(of({

                ...booking,

                status
            }));

            initialize();

            const badge: HTMLElement =
                fixture.nativeElement.querySelector('.status');

            expect(
                badge.getAttribute('data-status')
            ).toBe(status);
        }
    );
});

describe('BookingsInternalRouting', () => {

    it('protects the list route with the effective read permission', () => {

        const route = BOOKINGS_ROUTES.find(
            item => item.path === ''
        );

        expect(route?.component)
            .toBe(BookingListComponent);

        expect(route?.canActivate)
            .toContain(tenantPermissionGuard);

        expect(route?.data).toMatchObject(
            tenantPermissionData(
                'ALL',
                TENANT_PERMISSIONS.BOOKINGS_READ
            )
        );
    });

    it('protects the details route with the effective read permission', () => {

        const route = BOOKINGS_ROUTES.find(
            item => item.path === ':id'
        );

        expect(route?.component)
            .toBe(BookingDetailsComponent);

        expect(route?.canActivate)
            .toContain(tenantPermissionGuard);

        expect(route?.data).toMatchObject(
            tenantPermissionData(
                'ALL',
                TENANT_PERMISSIONS.BOOKINGS_READ
            )
        );
    });
});
