import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import {
    defer,
    firstValueFrom,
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
    TENANT_PERMISSIONS
} from '../../../core/auth/constants/tenant-permissions.constants';

import {
    tenantPermissionGuard
} from '../../../core/auth/guards/tenant-permission.guard';

import {
    AuthService
} from '../../../core/auth/services/auth';

import {
    TenantPermissionService
} from '../../../core/auth/services/tenant-permission.service';

import {
    TenantActionAuthorizationService
} from '../../../core/auth/services/tenant-action-authorization.service';

import {
    TENANT_ROUTE_PERMISSION_DATA_KEY,
    TenantRoutePermission
} from '../../../core/auth/models/tenant-route-permission.model';

import {
    AvailabilityContextService
} from '../availability/services/availability-context.service';

import {
    AvailableSlotsService
} from '../availability/services/available-slots.service';

import {
    currentAvailabilityLocalDate
} from '../availability/utils/availability-date.util';

import {
    AvailableSlot
} from '../availability/models/available-slot.model';

import {
    SpaService
} from '../catalog/models/spa-service.model';

import {
    SpaServiceService
} from '../catalog/services/spa-service.service';

import {
    Professional
} from '../professionals/models/professional.model';

import {
    ProfessionalServiceAssociation
} from '../professionals/models/professional-service.model';

import {
    ProfessionalService
} from '../professionals/services/professional.service';

import {
    BOOKING_CREATION_PERMISSIONS
} from './constants/booking-creation-permissions.constants';

import {
    BookingCustomerOption
} from './models/booking-customer-option.model';

import {
    Booking
} from './models/booking.model';

import {
    BookingCreationResult
} from './models/booking-creation-result.model';

import {
    BookingService
} from './services/booking.service';

import {
    BookingCustomerSearchService
} from './services/booking-customer-search.service';

import {
    BookingCreationContextService
} from './services/booking-creation-context.service';

import {
    BookingCreateComponent
} from './components/booking-create/booking-create.component';

import {
    BookingListComponent
} from './components/booking-list/booking-list.component';

import {
    BookingDetailsComponent
} from './components/booking-details/booking-details.component';

import {
    BookingsModule
} from './bookings.module';

import {
    BOOKINGS_ROUTES
} from './bookings-routing.module';

describe('AdministrativeBookingCreation', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const customerId =
        '33333333-3333-4333-8333-333333333333';

    const professionalId =
        '44444444-4444-4444-8444-444444444444';

    const serviceId =
        '55555555-5555-4555-8555-555555555555';

    const categoryId =
        '66666666-6666-4666-8666-666666666666';

    const bookingId =
        '77777777-7777-4777-8777-777777777777';

    const timezone = 'America/Sao_Paulo';

    const date = currentAvailabilityLocalDate(
        timezone,
        Date.now() + 24 * 60 * 60 * 1000
    );

    const timestamp = new Date().toISOString();

    const requiredPermissions = [
        TENANT_PERMISSIONS.BOOKINGS_READ,
        TENANT_PERMISSIONS.BOOKINGS_CREATE,
        TENANT_PERMISSIONS.CUSTOMERS_READ,
        TENANT_PERMISSIONS.SERVICES_READ,
        TENANT_PERMISSIONS.PROFESSIONALS_READ,
        TENANT_PERMISSIONS.AVAILABILITY_READ
    ];

    const customer: BookingCustomerOption = {
        id: customerId,
        fullName: 'Cliente de Homologacao',
        phone: '11999999999'
    };

    const spaService: SpaService = {
        id: serviceId,
        categoryId,
        name: 'Massagem Relaxante',
        description: null,
        durationMinutes: 60,
        bufferBeforeMinutes: 10,
        bufferAfterMinutes: 5,
        price: 180,
        status: 'ACTIVE',
        publicVisible: true,
        createdAt: timestamp,
        updatedAt: timestamp
    };

    const professional: Professional = {
        id: professionalId,
        fullName: 'Ana Oliveira',
        email: null,
        phone: null,
        biography: null,
        status: 'ACTIVE',
        publicVisible: true,
        createdAt: timestamp,
        updatedAt: timestamp
    };

    const association: ProfessionalServiceAssociation = {
        professionalId,
        serviceId,
        customPrice: 145,
        customDurationMinutes: 45
    };

    const slot: AvailableSlot = {
        start: `${date}T12:00:00Z`,
        end: `${date}T12:45:00Z`
    };

    const booking: Booking = {
        id: bookingId,
        tenantId,
        customerId,
        professionalId,
        serviceId,
        start: slot.start,
        end: slot.end,
        occupiedStart: `${date}T11:50:00Z`,
        occupiedEnd: `${date}T12:50:00Z`,
        status: 'CONFIRMED',
        serviceNameSnapshot: spaService.name,
        durationMinutesSnapshot: 45,
        bufferBeforeMinutesSnapshot: 10,
        bufferAfterMinutesSnapshot: 5,
        priceSnapshot: 145,
        customerMessage: null,
        expiresAt: null,
        createdAt: timestamp,
        updatedAt: timestamp,
        scheduleRevision: 0
    };

    function page<T>(content: readonly T[]) {
        return {
            content,
            totalElements: content.length,
            totalPages: content.length ? 1 : 0,
            number: 0,
            size: 20,
            numberOfElements: content.length,
            first: true,
            last: true,
            empty: content.length === 0
        };
    }

    const granted = signal<readonly string[]>([]);

    const permissionsReady = signal(true);
    const generation = signal(1);

    const contextGet = vi.fn();
    const catalogList = vi.fn();
    const catalogGet = vi.fn();
    const professionalsList = vi.fn();
    const professionalGet = vi.fn();
    const associationsList = vi.fn();
    const slotsList = vi.fn();
    const customersSearch = vi.fn();
    const createBooking = vi.fn();

    let context: BookingCreationContextService;

    beforeEach(async () => {

        granted.set(requiredPermissions);
        permissionsReady.set(true);
        generation.set(1);

        vi.resetAllMocks();

        contextGet.mockReturnValue(
            of({ tenantId, timezone })
        );

        catalogList.mockReturnValue(
            of(page([spaService]))
        );

        catalogGet.mockReturnValue(
            of(spaService)
        );

        professionalsList.mockReturnValue(
            of(page([professional]))
        );

        professionalGet.mockReturnValue(
            of(professional)
        );

        associationsList.mockReturnValue(
            of([association])
        );

        slotsList.mockReturnValue(
            of([slot])
        );

        customersSearch.mockReturnValue(
            of(page([customer]))
        );

        createBooking.mockReturnValue(
            of({
                booking,
                replayed: false
            } satisfies BookingCreationResult)
        );

        await TestBed.configureTestingModule({

            imports: [
                BookingsModule
            ],

            providers: [

                provideRouter([]),

                TenantActionAuthorizationService,
                BookingCreationContextService,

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

                        isAuthenticated: () => true,

                        generation: () => generation()
                    }
                },

                {
                    provide: TenantPermissionService,

                    useValue: {

                        ready: () => permissionsReady(),

                        hasAllPermissions: (
                            values: readonly string[]
                        ) => values.every(
                            value => granted().includes(value)
                        ),

                        hasAnyPermission: (
                            values: readonly string[]
                        ) => values.some(
                            value => granted().includes(value)
                        )
                    }
                },

                {
                    provide: AvailabilityContextService,
                    useValue: {
                        get: contextGet
                    }
                },

                {
                    provide: AvailableSlotsService,
                    useValue: {
                        list: slotsList
                    }
                },

                {
                    provide: SpaServiceService,
                    useValue: {
                        list: catalogList,
                        get: catalogGet
                    }
                },

                {
                    provide: ProfessionalService,
                    useValue: {
                        list: professionalsList,
                        get: professionalGet,
                        listServices: associationsList
                    }
                },

                {
                    provide: BookingCustomerSearchService,
                    useValue: {
                        search: customersSearch
                    }
                },

                {
                    provide: BookingService,
                    useValue: {
                        create: createBooking
                    }
                }
            ]

        }).compileComponents();

        context = TestBed.inject(
            BookingCreationContextService
        );

        vi.spyOn(
            TestBed.inject(Router),
            'navigate'
        ).mockResolvedValue(true);
    });

    describe('routing and permissions', () => {

        it('requires exactly the six creation permissions', () => {

            expect(
                BOOKING_CREATION_PERMISSIONS.length
            ).toBe(6);

            expect(
                new Set(BOOKING_CREATION_PERMISSIONS)
            ).toEqual(
                new Set(requiredPermissions)
            );
        });

        it('declares the creation route before the identifier route', () => {

            const createIndex = BOOKINGS_ROUTES.findIndex(
                route => route.path === 'new'
            );

            const detailsIndex = BOOKINGS_ROUTES.findIndex(
                route => route.path === ':id'
            );

            expect(createIndex).toBeGreaterThanOrEqual(0);

            expect(detailsIndex).toBeGreaterThan(createIndex);

            expect(
                BOOKINGS_ROUTES[createIndex].component
            ).toBe(BookingCreateComponent);
        });

        it('protects creation using the tenant permission guard', () => {

            const route = BOOKINGS_ROUTES.find(
                item => item.path === 'new'
            );

            expect(route?.canActivate)
                .toContain(tenantPermissionGuard);

            const requirement = route?.data?.[
                TENANT_ROUTE_PERMISSION_DATA_KEY
            ] as TenantRoutePermission | undefined;

            expect(requirement?.mode).toBe('ALL');

            expect(requirement?.permissions.length).toBe(6);

            expect(
                new Set(requirement?.permissions)
            ).toEqual(
                new Set(requiredPermissions)
            );
        });

        it('preserves the list and details routes', () => {

            const listRoute = BOOKINGS_ROUTES.find(
                route => route.path === ''
            );

            const detailsRoute = BOOKINGS_ROUTES.find(
                route => route.path === ':id'
            );

            expect(listRoute?.component)
                .toBe(BookingListComponent);

            expect(detailsRoute?.component)
                .toBe(BookingDetailsComponent);

            expect(listRoute?.canActivate)
                .toContain(tenantPermissionGuard);

            expect(detailsRoute?.canActivate)
                .toContain(tenantPermissionGuard);
        });
    });

    describe('creation context service', () => {

        it('loads the establishment timezone', async () => {

            expect(
                await firstValueFrom(context.timezone())
            ).toBe(timezone);

            expect(contextGet).toHaveBeenCalledTimes(1);
        });

        it.each(requiredPermissions)(
            'blocks context loading without permission %s',
            async permission => {

                granted.set(
                    requiredPermissions.filter(
                        value => value !== permission
                    )
                );

                await expect(
                    firstValueFrom(
                        defer(() => context.timezone())
                    )
                ).rejects.toThrow();

                expect(contextGet).not.toHaveBeenCalled();
            }
        );

        it('rejects context access while permissions are unavailable', async () => {

            permissionsReady.set(false);

            await expect(
                firstValueFrom(
                    defer(() => context.timezone())
                )
            ).rejects.toThrow();

            expect(contextGet).not.toHaveBeenCalled();
        });

        it('rejects a delayed response after session generation changes', async () => {

            const response = new Subject<{
                tenantId: string;
                timezone: string;
            }>();

            contextGet.mockReturnValue(response);

            const pending = firstValueFrom(
                context.timezone()
            );

            const assertion = expect(pending)
                .rejects.toThrow();

            generation.set(2);

            response.next({
                tenantId,
                timezone
            });

            response.complete();

            await assertion;
        });

        it('requests active catalog services with pagination', async () => {

            const response = await firstValueFrom(
                context.services(0)
            );

            expect(response.content)
                .toEqual([spaService]);

            expect(catalogList).toHaveBeenCalledWith(
                expect.objectContaining({
                    page: 0,
                    size: 20,
                    status: 'ACTIVE'
                })
            );
        });

        it('loads a paginated professional list', async () => {

            const response = await firstValueFrom(
                context.professionalPage(0)
            );

            expect(response.content)
                .toEqual([professional]);

            expect(professionalsList).toHaveBeenCalledWith(
                expect.objectContaining({
                    page: 0,
                    size: 20
                })
            );
        });

        it('resolves the professional-specific service configuration', async () => {

            const configuration = await firstValueFrom(
                context.configuration(
                    serviceId,
                    professionalId
                )
            );

            expect(configuration.professionalId)
                .toBe(professionalId);

            expect(configuration.serviceId)
                .toBe(serviceId);

            expect(configuration.durationMinutes)
                .toBe(45);

            expect(configuration.price)
                .toBe(145);

            expect(configuration.bufferBeforeMinutes)
                .toBe(10);

            expect(configuration.bufferAfterMinutes)
                .toBe(5);
        });

        it('rejects a professional without the selected service association', async () => {

            associationsList.mockReturnValue(
                of([])
            );

            await expect(
                firstValueFrom(
                    defer(() =>
                        context.configuration(
                            serviceId,
                            professionalId
                        )
                    )
                )
            ).rejects.toThrow();
        });

        it('rejects an inactive professional', async () => {

            professionalGet.mockReturnValue(
                of({
                    ...professional,
                    status: 'INACTIVE'
                })
            );

            await expect(
                firstValueFrom(
                    defer(() =>
                        context.configuration(
                            serviceId,
                            professionalId
                        )
                    )
                )
            ).rejects.toThrow();
        });

        it('requests slots using the effective duration and buffers', async () => {

            const result = await firstValueFrom(
                context.availableSlots(
                    serviceId,
                    professionalId,
                    date
                )
            );

            expect(result.slots).toEqual([slot]);

            expect(result.configuration.durationMinutes)
                .toBe(45);

            expect(slotsList).toHaveBeenCalledWith(
                expect.objectContaining({
                    professionalId,
                    date,
                    durationMinutes: 45,
                    bufferBeforeMinutes: 10,
                    bufferAfterMinutes: 5
                })
            );
        });

        it('does not request slots for an unassociated professional', async () => {

            associationsList.mockReturnValue(
                of([])
            );

            await expect(
                firstValueFrom(
                    defer(() =>
                        context.availableSlots(
                            serviceId,
                            professionalId,
                            date
                        )
                    )
                )
            ).rejects.toThrow();

            expect(slotsList).not.toHaveBeenCalled();
        });

        it('propagates service loading errors without returning invented data', async () => {

            catalogList.mockReturnValue(
                throwError(() => new HttpErrorResponse({
                    status: 503
                }))
            );

            await expect(
                firstValueFrom(context.services(0))
            ).rejects.toBeDefined();
        });
    });

    describe('creation component', () => {

        function createFixture() {

            const fixture = TestBed.createComponent(
                BookingCreateComponent
            );

            fixture.detectChanges();

            return fixture;
        }

        function selectValidBooking(
            fixture: ReturnType<typeof createFixture>
        ): void {

            const component = fixture.componentInstance;

            component.loadServices();
            component.loadProfessionals();

            component.selectCustomer(customer);
            component.selectService(spaService);
            component.selectProfessional(professional);

            fixture.detectChanges();

            const element = fixture.nativeElement as HTMLElement;

            const dateInput = element.querySelector<HTMLInputElement>(
                'input[formControlName="date"]'
            );

            expect(dateInput).not.toBeNull();

            if (!dateInput) {
                throw new Error(
                    'Booking date input was not rendered.'
                );
            }

            dateInput.value = date;

            dateInput.dispatchEvent(
                new Event('input', { bubbles: true })
            );

            dateInput.dispatchEvent(
                new Event('change', { bubbles: true })
            );

            fixture.detectChanges();

            component.loadSlots();

            fixture.detectChanges();

            component.selectSlot(slot);

            fixture.detectChanges();
        }

        it('creates the administrative booking component', () => {

            const fixture = createFixture();

            expect(fixture.componentInstance)
                .toBeTruthy();
        });

        it('does not submit an incomplete booking', () => {

            const fixture = createFixture();

            fixture.componentInstance.submit();

            expect(createBooking).not.toHaveBeenCalled();
        });

        it('does not submit without creation permission', () => {

            granted.set(
                requiredPermissions.filter(
                    permission =>
                        permission !== TENANT_PERMISSIONS.BOOKINGS_CREATE
                )
            );

            const fixture = createFixture();

            fixture.componentInstance.submit();

            expect(createBooking).not.toHaveBeenCalled();
        });

        it('does not submit when effective permissions are unavailable', () => {

            permissionsReady.set(false);

            const fixture = createFixture();

            fixture.componentInstance.submit();

            expect(createBooking).not.toHaveBeenCalled();
        });

        it('submits the selected customer, service, professional and slot', () => {

            const fixture = createFixture();

            selectValidBooking(fixture);

            fixture.componentInstance.submit();

            expect(createBooking).toHaveBeenCalledTimes(1);

            expect(createBooking).toHaveBeenCalledWith(
                expect.objectContaining({
                    customerId,
                    serviceId,
                    professionalId,
                    start: slot.start
                }),
                expect.any(String)
            );
        });

        it('prevents simultaneous duplicate submissions', () => {

            const response =
                new Subject<BookingCreationResult>();

            createBooking.mockReturnValue(response);

            const fixture = createFixture();

            selectValidBooking(fixture);

            fixture.componentInstance.submit();
            fixture.componentInstance.submit();

            expect(createBooking).toHaveBeenCalledTimes(1);

            response.next({
                booking,
                replayed: false
            });

            response.complete();
        });

        it('does not submit after creation permission is revoked', () => {

            const fixture = createFixture();

            selectValidBooking(fixture);

            granted.set(
                requiredPermissions.filter(
                    permission =>
                        permission !== TENANT_PERMISSIONS.BOOKINGS_CREATE
                )
            );

            fixture.detectChanges();

            fixture.componentInstance.submit();

            expect(createBooking).not.toHaveBeenCalled();
        });

        it('does not submit after the authentication generation changes', () => {

            const fixture = createFixture();

            selectValidBooking(fixture);

            generation.set(2);

            fixture.detectChanges();

            fixture.componentInstance.submit();

            expect(createBooking).not.toHaveBeenCalled();
        });
    });
});
