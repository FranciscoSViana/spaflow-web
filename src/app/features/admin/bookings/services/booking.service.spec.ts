import {
    TestBed
} from '@angular/core/testing';

import {
    provideHttpClient
} from '@angular/common/http';

import {
    HttpTestingController,
    TestRequest,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    firstValueFrom
} from 'rxjs';

import {
    environment
} from '../../../../../environments/environment';

import {
    AuthService
} from '../../../../core/auth/services/auth';

import {
    AuthenticatedUser
} from '../../../../core/auth/models/auth';

import {
    AUTHENTICATION_CONTEXT
} from '../../../../core/auth/context/authentication-context';

import {
    BookingService
} from './booking.service';

import {
    Booking
} from '../models/booking.model';

import {
    BookingStatusHistory
} from '../models/booking-status-history.model';

import {
    CreateBookingRequest
} from '../requests/create-booking.request';

describe('BookingService', () => {

    const endpoint =
        `${environment.apiUrl}/bookings`;

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const bookingId =
        '33333333-3333-4333-8333-333333333333';

    const customerId =
        '44444444-4444-4444-8444-444444444444';

    const professionalId =
        '55555555-5555-4555-8555-555555555555';

    const serviceId =
        '66666666-6666-4666-8666-666666666666';

    const otherId =
        '77777777-7777-4777-8777-777777777777';

    const historyId =
        '88888888-8888-4888-8888-888888888888';

    const key = 'booking-creation-test-001';

    const user: AuthenticatedUser = {

        tenantId,
        userId,
        context: 'TENANT',
        role: 'TENANT_OWNER',
        fullName: 'Administrative User',
        email: 'owner@spaflow.test'
    };

    const booking: Booking = {

        id: bookingId,
        tenantId,
        customerId,
        professionalId,
        serviceId,

        start: '2030-01-10T10:00:00Z',
        end: '2030-01-10T11:00:00Z',

        occupiedStart: '2030-01-10T09:50:00Z',
        occupiedEnd: '2030-01-10T11:15:00Z',

        status: 'PENDING_CONFIRMATION',

        serviceNameSnapshot: 'Massagem Relaxante',
        durationMinutesSnapshot: 60,

        bufferBeforeMinutesSnapshot: 10,
        bufferAfterMinutesSnapshot: 15,

        priceSnapshot: 180,

        customerMessage: null,

        expiresAt: '2030-01-09T09:05:00Z',

        createdAt: '2030-01-09T09:00:00Z',
        updatedAt: '2030-01-09T09:00:00Z',

        scheduleRevision: 0
    };

    const creationRequest: CreateBookingRequest = {

        customerId,
        professionalId,
        serviceId,
        start: booking.start
    };

    const history: BookingStatusHistory = {

        id: historyId,
        tenantId,
        bookingId,

        previousStatus: null,
        newStatus: 'PENDING_CONFIRMATION',

        changedBy: userId,
        reason: null,
        changedAt: booking.createdAt,

        actorType: 'ADMIN_USER',
        actorCustomerId: null
    };

    const rescheduled: Booking = {

        ...booking,

        start: '2030-01-10T12:00:00Z',
        end: '2030-01-10T13:00:00Z',

        occupiedStart: '2030-01-10T11:50:00Z',
        occupiedEnd: '2030-01-10T13:15:00Z',

        scheduleRevision: 1
    };

    let service: BookingService;

    let http: HttpTestingController;

    const auth = {

        user: vi.fn(),

        generation: vi.fn(),

        isAuthenticated: vi.fn(),

        busy: vi.fn()
    };

    beforeEach(() => {

        auth.user.mockReturnValue(user);

        auth.generation.mockReturnValue(1);

        auth.isAuthenticated.mockReturnValue(true);

        auth.busy.mockReturnValue(false);

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting(),

                {
                    provide: AuthService,
                    useValue: auth
                }
            ]
        });

        service = TestBed.inject(BookingService);

        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {

        http.verify();

        vi.clearAllMocks();
    });

    function expectRequest(
        url: string,
        method: string
    ): TestRequest {

        const request = http.expectOne(
            candidate => candidate.url === url
        );

        expect(request.request.method)
            .toBe(method);

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        expect(
            request.request.headers.has('Authorization')
        ).toBe(false);

        return request;
    }

    // =============================================
    // CONSULTAS
    // =============================================

    it('should list bookings without filters', async () => {

        const result = firstValueFrom(
            service.list()
        );

        const request =
            expectRequest(endpoint, 'GET');

        expect(request.request.params.keys())
            .toEqual([]);

        request.flush([booking]);

        expect(await result).toEqual([booking]);
    });

    it('should accept an empty booking list', async () => {

        const result = firstValueFrom(
            service.list()
        );

        expectRequest(endpoint, 'GET').flush([]);

        expect(await result).toEqual([]);
    });

    it('should send all supported filters', async () => {

        const from = '2030-01-10T09:00:00Z';

        const to = '2030-01-10T12:00:00Z';

        const result = firstValueFrom(
            service.list({
                customerId,
                professionalId,
                status: 'PENDING_CONFIRMATION',
                from,
                to
            })
        );

        const request =
            expectRequest(endpoint, 'GET');

        expect(request.request.params.get('customerId'))
            .toBe(customerId);

        expect(request.request.params.get('professionalId'))
            .toBe(professionalId);

        expect(request.request.params.get('status'))
            .toBe('PENDING_CONFIRMATION');

        expect(
            Date.parse(
                request.request.params.get('from') ?? ''
            )
        ).toBe(Date.parse(from));

        expect(
            Date.parse(
                request.request.params.get('to') ?? ''
            )
        ).toBe(Date.parse(to));

        expect(request.request.params.has('tenantId'))
            .toBe(false);

        expect(request.request.params.has('page'))
            .toBe(false);

        expect(request.request.params.has('size'))
            .toBe(false);

        request.flush([booking]);

        expect(await result).toHaveLength(1);
    });

    it('should accept overlapping bookings', async () => {

        const result = firstValueFrom(
            service.list({
                from: '2030-01-10T10:30:00Z',
                to: '2030-01-10T11:30:00Z'
            })
        );

        expectRequest(endpoint, 'GET')
            .flush([booking]);

        expect(await result).toHaveLength(1);
    });

    it('should reject inconsistent customer filters', async () => {

        const result = firstValueFrom(
            service.list({
                customerId: otherId
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'GET')
            .flush([booking]);

        await assertion;
    });

    it('should reject inconsistent professional filters', async () => {

        const result = firstValueFrom(
            service.list({
                professionalId: otherId
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'GET')
            .flush([booking]);

        await assertion;
    });

    it('should reject inconsistent status filters', async () => {

        const result = firstValueFrom(
            service.list({
                status: 'CONFIRMED'
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'GET')
            .flush([booking]);

        await assertion;
    });

    it('should reject bookings ending at the lower boundary', async () => {

        const result = firstValueFrom(
            service.list({
                from: booking.end
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'GET')
            .flush([booking]);

        await assertion;
    });

    it('should reject bookings starting at the upper boundary', async () => {

        const result = firstValueFrom(
            service.list({
                to: booking.start
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'GET')
            .flush([booking]);

        await assertion;
    });

    it('should reject duplicate booking identifiers', async () => {

        const result = firstValueFrom(
            service.list()
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'GET')
            .flush([booking, booking]);

        await assertion;
    });

    it('should reject foreign tenant bookings', async () => {

        const result = firstValueFrom(
            service.list()
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'GET')
            .flush([
                {
                    ...booking,
                    tenantId: otherId
                }
            ]);

        await assertion;
    });

    it('should reject an invalid list response', async () => {

        const result = firstValueFrom(
            service.list()
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'GET')
            .flush({
                content: [booking]
            });

        await assertion;
    });

    it('should reject an invalid date range without HTTP', async () => {

        await expect(
            firstValueFrom(
                service.list({
                    from: booking.end,
                    to: booking.start
                })
            )
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should get a booking by identifier', async () => {

        const result = firstValueFrom(
            service.get(bookingId)
        );

        expectRequest(
            `${endpoint}/${bookingId}`,
            'GET'
        ).flush(booking);

        expect(await result).toEqual(booking);
    });

    it('should reject a different booking identifier', async () => {

        const result = firstValueFrom(
            service.get(bookingId)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(
            `${endpoint}/${bookingId}`,
            'GET'
        ).flush({
            ...booking,
            id: otherId
        });

        await assertion;
    });

    it('should reject a foreign tenant detail response', async () => {

        const result = firstValueFrom(
            service.get(bookingId)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(
            `${endpoint}/${bookingId}`,
            'GET'
        ).flush({
            ...booking,
            tenantId: otherId
        });

        await assertion;
    });

    // =============================================
    // HISTORICO
    // =============================================

    it('should load booking status history', async () => {

        const result = firstValueFrom(
            service.history(bookingId)
        );

        expectRequest(
            `${endpoint}/${bookingId}/history`,
            'GET'
        ).flush([history]);

        expect(await result).toEqual([history]);
    });

    it('loads reschedules with the authorized display identity', async () => {
        const event = {
            id: historyId, bookingId,
            previousStart: '2030-01-10T12:00:00Z', previousEnd: '2030-01-10T13:00:00Z',
            newStart: '2030-01-10T14:00:00Z', newEnd: '2030-01-10T15:00:00Z',
            changedAt: '2030-01-10T11:00:00Z', changedBy: historyId,
            reason: null, actorType: 'ADMIN_USER', actorCustomerId: null,
            bookingRecordNumber: '8', actorIdentity: { recordNumber: '2', name: 'Ana Oliveira' }
        };
        const result = firstValueFrom(service.reschedules(bookingId));
        expectRequest(`${endpoint}/${bookingId}/reschedules`, 'GET').flush([event]);
        expect(await result).toEqual([event]);
    });

    it('rejects reschedules belonging to a different booking', async () => {
        const result = firstValueFrom(service.reschedules(bookingId));
        const assertion = expect(result).rejects.toThrow();
        expectRequest(`${endpoint}/${bookingId}/reschedules`, 'GET').flush([{
            id: historyId, bookingId: otherId,
            previousStart: '2030-01-10T12:00:00Z', previousEnd: '2030-01-10T13:00:00Z',
            newStart: '2030-01-10T14:00:00Z', newEnd: '2030-01-10T15:00:00Z',
            changedAt: '2030-01-10T11:00:00Z', changedBy: historyId,
            reason: null, actorType: 'ADMIN_USER', actorCustomerId: null
        }]);
        await assertion;
    });

    it('should reject history for another booking', async () => {

        const result = firstValueFrom(
            service.history(bookingId)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(
            `${endpoint}/${bookingId}/history`,
            'GET'
        ).flush([
            {
                ...history,
                bookingId: otherId
            }
        ]);

        await assertion;
    });

    it('should reject history from another tenant', async () => {

        const result = firstValueFrom(
            service.history(bookingId)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(
            `${endpoint}/${bookingId}/history`,
            'GET'
        ).flush([
            {
                ...history,
                tenantId: otherId
            }
        ]);

        await assertion;
    });

    // =============================================
    // CRIACAO E IDEMPOTENCIA
    // =============================================

    it('should create a new booking with HTTP 201', async () => {

        const result = firstValueFrom(
            service.create(
                creationRequest,
                key
            )
        );

        const request =
            expectRequest(endpoint, 'POST');

        expect(
            request.request.headers.get('Idempotency-Key')
        ).toBe(key);

        expect(request.request.body).toMatchObject({
            customerId,
            professionalId,
            serviceId
        });

        expect(request.request.body)
            .not.toHaveProperty('tenantId');

        expect(request.request.body)
            .not.toHaveProperty('priceSnapshot');

        expect(request.request.body)
            .not.toHaveProperty('status');

        request.flush(
            booking,
            {
                status: 201,
                statusText: 'Created'
            }
        );

        expect(await result).toEqual({
            booking,
            replayed: false
        });
    });

    it('should distinguish an idempotent HTTP 200 replay', async () => {

        const result = firstValueFrom(
            service.create(creationRequest, key)
        );

        expectRequest(endpoint, 'POST')
            .flush(booking);

        expect(await result).toEqual({
            booking,
            replayed: true
        });
    });

    it('should accept the current state of a rescheduled replay', async () => {

        const current: Booking = {

            ...rescheduled,
            status: 'CONFIRMED',
            expiresAt: null
        };

        const result = firstValueFrom(
            service.create(creationRequest, key)
        );

        expectRequest(endpoint, 'POST')
            .flush(current);

        expect(await result).toEqual({
            booking: current,
            replayed: true
        });
    });

    it('should preserve the supplied key across explicit attempts', async () => {

        const first = firstValueFrom(
            service.create(creationRequest, key)
        );

        const firstAssertion =
            expect(first).rejects.toMatchObject({
                status: 503
            });

        const firstRequest =
            expectRequest(endpoint, 'POST');

        expect(
            firstRequest.request.headers.get('Idempotency-Key')
        ).toBe(key);

        firstRequest.flush(
            {},
            {
                status: 503,
                statusText: 'Service Unavailable'
            }
        );

        await firstAssertion;

        http.expectNone(() => true);

        const second = firstValueFrom(
            service.create(creationRequest, key)
        );

        const secondRequest =
            expectRequest(endpoint, 'POST');

        expect(
            secondRequest.request.headers.get('Idempotency-Key')
        ).toBe(key);

        expect(secondRequest.request.body)
            .toEqual(firstRequest.request.body);

        secondRequest.flush(booking);

        expect((await second).replayed).toBe(true);
    });

    it.each([
        '',
        'public-booking:invalid',
        'a'.repeat(129)
    ])('should reject invalid idempotency keys', async invalidKey => {

        await expect(
            firstValueFrom(
                service.create(
                    creationRequest,
                    invalidKey
                )
            )
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject a different customer in a creation response', async () => {

        const result = firstValueFrom(
            service.create(creationRequest, key)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'POST')
            .flush({

                ...booking,
                customerId: otherId

            }, {

                status: 201,
                statusText: 'Created'
            });

        await assertion;
    });

    it('should reject a different professional in a creation response', async () => {

        const result = firstValueFrom(
            service.create(creationRequest, key)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'POST')
            .flush({
                ...booking,
                professionalId: otherId
            });

        await assertion;
    });

    it('should reject a different service in a replay', async () => {

        const result = firstValueFrom(
            service.create(creationRequest, key)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'POST')
            .flush({
                ...booking,
                serviceId: otherId
            });

        await assertion;
    });

    it('should reject unexpected state on HTTP 201 creation', async () => {

        const result = firstValueFrom(
            service.create(creationRequest, key)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'POST')
            .flush({

                ...booking,
                status: 'CONFIRMED',
                expiresAt: null

            }, {

                status: 201,
                statusText: 'Created'
            });

        await assertion;
    });

    it('should reject a different start on HTTP 201 creation', async () => {

        const result = firstValueFrom(
            service.create(creationRequest, key)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'POST')
            .flush(
                rescheduled,
                {
                    status: 201,
                    statusText: 'Created'
                }
            );

        await assertion;
    });

    it('should reject an unexpected success status', async () => {

        const result = firstValueFrom(
            service.create(creationRequest, key)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(endpoint, 'POST')
            .flush(
                booking,
                {
                    status: 202,
                    statusText: 'Accepted'
                }
            );

        await assertion;
    });

    it('should send an explicitly requested policy override', async () => {

        const result = firstValueFrom(
            service.create({
                ...creationRequest,
                overrideRequested: true,
                overrideReason: 'Administrative exception'
            }, key)
        );

        const request =
            expectRequest(endpoint, 'POST');

        expect(request.request.body).toMatchObject({

            overrideRequested: true,

            overrideReason: 'Administrative exception'
        });

        request.flush(
            booking,
            {
                status: 201,
                statusText: 'Created'
            }
        );

        expect((await result).replayed).toBe(false);
    });

    it('should reject invalid creation data without HTTP', async () => {

        await expect(
            firstValueFrom(
                service.create({
                    ...creationRequest,
                    customerId: 'invalid'
                }, key)
            )
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    // =============================================
    // OPERACOES ADMINISTRATIVAS
    // =============================================

    it.each([
        ['confirm', 'confirm', 'CONFIRMED'],
        ['complete', 'complete', 'COMPLETED'],
        ['markNoShow', 'no-show', 'NO_SHOW']
    ] as const)(
        'should execute %s without a request body',
        async (method, action, status) => {

            const result = firstValueFrom(
                service[method](bookingId)
            );

            const request = expectRequest(
                `${endpoint}/${bookingId}/${action}`,
                'PATCH'
            );

            expect(request.request.body).toBeNull();

            request.flush({

                ...booking,

                status,

                expiresAt: null
            });

            expect((await result).status)
                .toBe(status);
        }
    );

    it('should cancel without requesting an override', async () => {

        const result = firstValueFrom(
            service.cancel(bookingId)
        );

        const request = expectRequest(
            `${endpoint}/${bookingId}/cancel`,
            'PATCH'
        );

        expect(request.request.body)
            .not.toHaveProperty('tenantId');

        expect(
            request.request.body?.overrideRequested
        ).not.toBe(true);

        request.flush({
            ...booking,
            status: 'CANCELLED',
            expiresAt: null
        });

        expect((await result).status)
            .toBe('CANCELLED');
    });

    it('should cancel with an authorized override request', async () => {

        const result = firstValueFrom(
            service.cancel(bookingId, {

                overrideRequested: true,

                overrideReason: 'Administrative exception'
            })
        );

        const request = expectRequest(
            `${endpoint}/${bookingId}/cancel`,
            'PATCH'
        );

        expect(request.request.body).toMatchObject({

            overrideRequested: true,

            overrideReason: 'Administrative exception'
        });

        request.flush({

            ...booking,

            status: 'CANCELLED',

            expiresAt: null
        });

        expect((await result).status)
            .toBe('CANCELLED');
    });

    it('should reschedule with a new start and reason', async () => {

        const result = firstValueFrom(
            service.reschedule(bookingId, {

                start: rescheduled.start,

                reason: 'Customer requested a new time'
            })
        );

        const request = expectRequest(
            `${endpoint}/${bookingId}/reschedule`,
            'PATCH'
        );

        expect(
            Date.parse(request.request.body.start)
        ).toBe(Date.parse(rescheduled.start));

        expect(request.request.body.reason)
            .toBe('Customer requested a new time');

        expect(request.request.body)
            .not.toHaveProperty('tenantId');

        expect(request.request.body)
            .not.toHaveProperty('scheduleRevision');

        request.flush(rescheduled);

        expect((await result).scheduleRevision)
            .toBe(1);
    });

    it('should reject an override without justification', async () => {

        await expect(
            firstValueFrom(
                service.cancel(bookingId, {
                    overrideRequested: true
                })
            )
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject an inconsistent action status', async () => {

        const result = firstValueFrom(
            service.confirm(bookingId)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(
            `${endpoint}/${bookingId}/confirm`,
            'PATCH'
        ).flush(booking);

        await assertion;
    });

    it('should reject an action targeting another booking', async () => {

        const result = firstValueFrom(
            service.complete(bookingId)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(
            `${endpoint}/${bookingId}/complete`,
            'PATCH'
        ).flush({
            ...booking,
            id: otherId,
            status: 'COMPLETED',
            expiresAt: null
        });

        await assertion;
    });

    it('should reject an action response from another tenant', async () => {

        const result = firstValueFrom(
            service.confirm(bookingId)
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(
            `${endpoint}/${bookingId}/confirm`,
            'PATCH'
        ).flush({
            ...booking,
            tenantId: otherId,
            status: 'CONFIRMED',
            expiresAt: null
        });

        await assertion;
    });

    it('should reject an inconsistent rescheduled start', async () => {

        const result = firstValueFrom(
            service.reschedule(bookingId, {
                start: rescheduled.start
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(
            `${endpoint}/${bookingId}/reschedule`,
            'PATCH'
        ).flush({
            ...booking,
            scheduleRevision: 1
        });

        await assertion;
    });

    it('should reject an invalid reschedule revision', async () => {

        const result = firstValueFrom(
            service.reschedule(bookingId, {
                start: rescheduled.start
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        expectRequest(
            `${endpoint}/${bookingId}/reschedule`,
            'PATCH'
        ).flush({
            ...rescheduled,
            scheduleRevision: 0
        });

        await assertion;
    });

    it.each([
        'get',
        'history',
        'confirm',
        'cancel',
        'complete',
        'markNoShow'
    ] as const)(
        'should reject invalid identifiers in %s',
        async method => {

            await expect(
                firstValueFrom<Booking | readonly BookingStatusHistory[]>(
                    service[method]('invalid')
                )
            ).rejects.toThrow();

            http.expectNone(() => true);
        }
    );

    // =============================================
    // SESSAO E ISOLAMENTO
    // =============================================

    it('should reject unauthenticated sessions', async () => {

        auth.isAuthenticated.mockReturnValue(false);

        await expect(
            firstValueFrom(service.list())
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject busy authentication sessions', async () => {

        auth.busy.mockReturnValue(true);

        await expect(
            firstValueFrom(service.list())
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject a non-tenant authentication context', async () => {

        auth.user.mockReturnValue({

            ...user,

            context: 'PLATFORM',

            role: 'PLATFORM_OWNER'
        });

        await expect(
            firstValueFrom(service.list())
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject an invalid tenant identifier', async () => {

        auth.user.mockReturnValue({

            ...user,

            tenantId: null
        });

        await expect(
            firstValueFrom(service.list())
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject an invalid session generation', async () => {

        auth.generation.mockReturnValue(-1);

        await expect(
            firstValueFrom(service.list())
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject a response after session replacement', async () => {

        const result = firstValueFrom(
            service.get(bookingId)
        );

        const assertion =
            expect(result).rejects.toThrow();

        const request = expectRequest(
            `${endpoint}/${bookingId}`,
            'GET'
        );

        auth.generation.mockReturnValue(2);

        request.flush(booking);

        await assertion;
    });

    it('should reject a response after tenant change', async () => {

        const result = firstValueFrom(
            service.list()
        );

        const assertion =
            expect(result).rejects.toThrow();

        const request =
            expectRequest(endpoint, 'GET');

        auth.user.mockReturnValue({
            ...user,
            tenantId: otherId
        });

        request.flush([booking]);

        await assertion;
    });

    it('should reject a response after user change', async () => {

        const result = firstValueFrom(
            service.list()
        );

        const assertion =
            expect(result).rejects.toThrow();

        const request =
            expectRequest(endpoint, 'GET');

        auth.user.mockReturnValue({
            ...user,
            userId: otherId
        });

        request.flush([booking]);

        await assertion;
    });

    it('should reject a response after logout', async () => {

        const result = firstValueFrom(
            service.list()
        );

        const assertion =
            expect(result).rejects.toThrow();

        const request =
            expectRequest(endpoint, 'GET');

        auth.isAuthenticated.mockReturnValue(false);

        auth.user.mockReturnValue(null);

        request.flush([booking]);

        await assertion;
    });

    it('should reject a response after an administrative role change', async () => {

        const result = firstValueFrom(
            service.list()
        );

        const assertion =
            expect(result).rejects.toThrow();

        const request =
            expectRequest(endpoint, 'GET');

        auth.user.mockReturnValue({
            ...user,
            role: 'TENANT_STAFF'
        });

        request.flush([booking]);

        await assertion;
    });

    it('should not propagate an error body from a replaced session', async () => {

        const result = firstValueFrom(
            service.list()
        );

        const assertion =
            expect(result).rejects.toThrow(
                'O contexto da sessão de agendamentos foi alterado.'
            );

        const request =
            expectRequest(endpoint, 'GET');

        auth.generation.mockReturnValue(2);

        request.flush(
            {
                message: 'Previous session information'
            },
            {
                status: 403,
                statusText: 'Forbidden'
            }
        );

        await assertion;
    });

    it('should capture the session at subscription time', async () => {

        const observable =
            service.list();

        http.expectNone(() => true);

        auth.user.mockReturnValue({
            ...user,
            tenantId: otherId
        });

        auth.generation.mockReturnValue(2);

        const result =
            firstValueFrom(observable);

        expectRequest(endpoint, 'GET')
            .flush([
                {
                    ...booking,
                    tenantId: otherId
                }
            ]);

        expect((await result)[0].tenantId)
            .toBe(otherId);
    });

    // =============================================
    // ERROS HTTP DO BACKEND
    // =============================================

    it.each([
        [400, 'Bad Request'],
        [401, 'Unauthorized'],
        [403, 'Forbidden'],
        [404, 'Not Found'],
        [409, 'Conflict'],
        [422, 'Unprocessable Entity'],
        [429, 'Too Many Requests'],
        [500, 'Internal Server Error']
    ] as const)(
        'should propagate HTTP %s without service retry',
        async (status, statusText) => {

            const result = firstValueFrom(
                service.confirm(bookingId)
            );

            const assertion =
                expect(result).rejects.toMatchObject({
                    status
                });

            expectRequest(
                `${endpoint}/${bookingId}/confirm`,
                'PATCH'
            ).flush(
                {},
                {
                    status,
                    statusText
                }
            );

            await assertion;

            http.expectNone(() => true);
        }
    );
});
