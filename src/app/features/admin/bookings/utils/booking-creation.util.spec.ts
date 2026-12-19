import {
    describe,
    it,
    expect
} from 'vitest';

import {
    SpaService
} from '../../catalog/models/spa-service.model';

import {
    Professional
} from '../../professionals/models/professional.model';

import {
    ProfessionalServiceAssociation
} from '../../professionals/models/professional-service.model';

import {
    CreateBookingRequest
} from '../requests/create-booking.request';

import {
    BookingSessionSnapshot
} from './booking-session.util';

import {
    resolveBookingServiceConfiguration,
    createBookingFingerprint,
    prepareBookingCreationAttempt,
    sameBookingCreationSession
} from './booking-creation.util';

describe('BookingCreationUtil', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const serviceId =
        '33333333-3333-4333-8333-333333333333';

    const professionalId =
        '44444444-4444-4444-8444-444444444444';

    const customerId =
        '55555555-5555-4555-8555-555555555555';

    const instant =
        '2026-12-20T12:00:00Z';

    const service: SpaService = {

        id: serviceId,

        categoryId: tenantId,

        name: 'Massagem Relaxante',

        description: null,

        durationMinutes: 60,

        bufferBeforeMinutes: 10,

        bufferAfterMinutes: 15,

        price: 180,

        status: 'ACTIVE',

        publicVisible: false,

        createdAt: instant,

        updatedAt: instant
    };

    const professional: Professional = {

        id: professionalId,

        fullName: 'Ana Oliveira',

        email: null,

        phone: null,

        biography: null,

        status: 'ACTIVE',

        publicVisible: false,

        createdAt: instant,

        updatedAt: instant
    };

    const association: ProfessionalServiceAssociation = {

        professionalId,

        serviceId,

        customPrice: null,

        customDurationMinutes: null
    };

    const session: BookingSessionSnapshot = {

        tenantId,

        userId,

        role: 'TENANT_OWNER',

        generation: 1
    };

    const request: CreateBookingRequest = {

        customerId,

        professionalId,

        serviceId,

        start: instant
    };

    it('uses default price', () => {

        expect(
            resolveBookingServiceConfiguration(
                service,
                professional,
                association
            ).price
        ).toBe(180);
    });

    it('uses default duration', () => {

        expect(
            resolveBookingServiceConfiguration(
                service,
                professional,
                association
            ).durationMinutes
        ).toBe(60);
    });

    it('uses custom price', () => {

        expect(
            resolveBookingServiceConfiguration(
                service,
                professional,
                {
                    ...association,
                    customPrice: 220
                }
            ).price
        ).toBe(220);
    });

    it('preserves a custom zero price', () => {

        expect(
            resolveBookingServiceConfiguration(
                service,
                professional,
                {
                    ...association,
                    customPrice: 0
                }
            ).price
        ).toBe(0);
    });

    it('uses custom duration and preserves buffers', () => {

        const result =
            resolveBookingServiceConfiguration(
                service,
                professional,
                {
                    ...association,
                    customDurationMinutes: 90
                }
            );

        expect(result.durationMinutes).toBe(90);

        expect(result.bufferBeforeMinutes).toBe(10);

        expect(result.bufferAfterMinutes).toBe(15);

        expect(result.occupiedMinutes).toBe(115);
    });

    it('does not require public visibility', () => {

        expect(
            resolveBookingServiceConfiguration(
                service,
                professional,
                association
            )
        ).toBeDefined();
    });

    it('rejects inactive services', () => {

        expect(() =>
            resolveBookingServiceConfiguration(
                {
                    ...service,
                    status: 'INACTIVE'
                },
                professional,
                association
            )
        ).toThrow();
    });

    it('rejects inactive professionals', () => {

        expect(() =>
            resolveBookingServiceConfiguration(
                service,
                {
                    ...professional,
                    status: 'INACTIVE'
                },
                association
            )
        ).toThrow();
    });

    it('rejects unrelated service associations', () => {

        expect(() =>
            resolveBookingServiceConfiguration(
                service,
                professional,
                {
                    ...association,
                    serviceId: customerId
                }
            )
        ).toThrow();
    });

    it('rejects unrelated professionals', () => {

        expect(() =>
            resolveBookingServiceConfiguration(
                service,
                professional,
                {
                    ...association,
                    professionalId: customerId
                }
            )
        ).toThrow();
    });

    it.each([0, 4, 481, 5.5, NaN])(
        'rejects invalid custom duration %s',
        (duration: number) => {

            expect(() =>
                resolveBookingServiceConfiguration(
                    service,
                    professional,
                    {
                        ...association,
                        customDurationMinutes: duration
                    }
                )
            ).toThrow();
        }
    );

    it.each([-1, 241, 2.5])(
        'rejects invalid buffer %s',
        (buffer: number) => {

            expect(() =>
                resolveBookingServiceConfiguration(
                    {
                        ...service,
                        bufferBeforeMinutes: buffer
                    },
                    professional,
                    association
                )
            ).toThrow();
        }
    );

    it.each([-1, NaN, Infinity, 1.123])(
        'rejects invalid price %s',
        (price: number) => {

            expect(() =>
                resolveBookingServiceConfiguration(
                    service,
                    professional,
                    {
                        ...association,
                        customPrice: price
                    }
                )
            ).toThrow();
        }
    );

    it('returns immutable configuration', () => {

        expect(
            Object.isFrozen(
                resolveBookingServiceConfiguration(
                    service,
                    professional,
                    association
                )
            )
        ).toBe(true);
    });

    it('normalizes equivalent requests', () => {

        expect(
            createBookingFingerprint(request)
        ).toBe(
            createBookingFingerprint({
                ...request,
                customerMessage: null,
                overrideRequested: false,
                overrideReason: null
            })
        );
    });

    it('detects changed request data', () => {

        expect(
            createBookingFingerprint(request)
        ).not.toBe(
            createBookingFingerprint({
                ...request,
                customerMessage: 'Alterado'
            })
        );
    });

    it('generates an idempotency key', () => {

        const attempt =
            prepareBookingCreationAttempt(
                session,
                request,
                null,
                () => 'admin-booking-001'
            );

        expect(
            attempt.idempotencyKey
        ).toBe('admin-booking-001');
    });

    it('reuses the same unresolved attempt', () => {

        const previous =
            prepareBookingCreationAttempt(
                session,
                request,
                null,
                () => 'admin-booking-001'
            );

        const retry =
            prepareBookingCreationAttempt(
                session,
                request,
                previous,
                () => {
                    throw new Error(
                        'Must not generate another key'
                    );
                }
            );

        expect(retry).toBe(previous);
    });

    it('rejects a changed unresolved request', () => {

        const previous =
            prepareBookingCreationAttempt(
                session,
                request,
                null,
                () => 'admin-booking-001'
            );

        expect(() =>
            prepareBookingCreationAttempt(
                session,
                {
                    ...request,
                    customerMessage: 'Alterado'
                },
                previous
            )
        ).toThrow();
    });

    it('rejects reuse after session generation changes', () => {

        const previous =
            prepareBookingCreationAttempt(
                session,
                request,
                null,
                () => 'admin-booking-001'
            );

        expect(() =>
            prepareBookingCreationAttempt(
                {
                    ...session,
                    generation: 2
                },
                request,
                previous
            )
        ).toThrow();
    });

    it('rejects reuse in another tenant', () => {

        const previous =
            prepareBookingCreationAttempt(
                session,
                request,
                null,
                () => 'admin-booking-001'
            );

        expect(() =>
            prepareBookingCreationAttempt(
                {
                    ...session,
                    tenantId: customerId
                },
                request,
                previous
            )
        ).toThrow();
    });

    it('rejects reserved idempotency keys', () => {

        expect(() =>
            prepareBookingCreationAttempt(
                session,
                request,
                null,
                () => 'public-booking:invalid'
            )
        ).toThrow();
    });

    it('preserves an immutable attempt', () => {

        const attempt =
            prepareBookingCreationAttempt(
                session,
                request,
                null,
                () => 'admin-booking-001'
            );

        expect(Object.isFrozen(attempt)).toBe(true);

        expect(Object.isFrozen(attempt.session)).toBe(true);

        expect(Object.isFrozen(attempt.request)).toBe(true);
    });

    it('recognizes equivalent sessions', () => {

        expect(
            sameBookingCreationSession(
                session,
                { ...session }
            )
        ).toBe(true);
    });

    it('rejects another user session', () => {

        expect(
            sameBookingCreationSession(
                session,
                {
                    ...session,
                    userId: customerId
                }
            )
        ).toBe(false);
    });
});
