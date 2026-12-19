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
    isCatalogUuid,
    isCatalogPrice
} from '../../catalog/validators/catalog-response.validator';

import {
    BookingServiceConfiguration
} from '../models/booking-service-configuration.model';

import {
    CreateBookingRequest
} from '../requests/create-booking.request';

import {
    normalizeCreateBookingRequest,
    requireBookingIdempotencyKey
} from '../validators/booking-request.validator';

import {
    BookingSessionSnapshot
} from './booking-session.util';

export interface BookingCreationAttempt {

    readonly session: BookingSessionSnapshot;

    readonly request: CreateBookingRequest;

    readonly fingerprint: string;

    readonly idempotencyKey: string;
}

function requireInteger(
    value: unknown,
    minimum: number,
    maximum: number
): number {

    if (
        typeof value !== 'number'
        || !Number.isSafeInteger(value)
        || value < minimum
        || value > maximum
    ) {
        throw new Error(
            'Configuração de duração inválida.'
        );
    }

    return value;
}

export function resolveBookingServiceConfiguration(
    service: SpaService,
    professional: Professional,
    association: ProfessionalServiceAssociation
): BookingServiceConfiguration {

    if (
        !service
        || !professional
        || !association
        || !isCatalogUuid(service.id)
        || !isCatalogUuid(professional.id)
        || !isCatalogUuid(association.serviceId)
        || !isCatalogUuid(association.professionalId)
        || service.status !== 'ACTIVE'
        || professional.status !== 'ACTIVE'
        || association.serviceId.toLowerCase()
            !== service.id.toLowerCase()
        || association.professionalId.toLowerCase()
            !== professional.id.toLowerCase()
    ) {
        throw new Error(
            'Serviço indisponível para o profissional.'
        );
    }

    if (
        typeof service.name !== 'string'
        || service.name.trim().length === 0
        || service.name.length > 150
    ) {
        throw new Error(
            'Nome do serviço inválido.'
        );
    }

    const defaultDuration: number =
        requireInteger(
            service.durationMinutes,
            5,
            480
        );

    if (!isCatalogPrice(service.price)) {
        throw new Error(
            'Preço padrão do serviço inválido.'
        );
    }

    const durationMinutes: number =
        association.customDurationMinutes === null
            ? defaultDuration
            : requireInteger(
                association.customDurationMinutes,
                5,
                480
            );

    const bufferBeforeMinutes: number =
        requireInteger(
            service.bufferBeforeMinutes,
            0,
            240
        );

    const bufferAfterMinutes: number =
        requireInteger(
            service.bufferAfterMinutes,
            0,
            240
        );

    const occupiedMinutes: number =
        durationMinutes
        + bufferBeforeMinutes
        + bufferAfterMinutes;

    if (
        occupiedMinutes < 5
        || occupiedMinutes > 960
    ) {
        throw new Error(
            'Intervalo de ocupação inválido.'
        );
    }

    const price: number =
        association.customPrice === null
            ? service.price
            : association.customPrice;

    if (!isCatalogPrice(price)) {
        throw new Error(
            'Preço efetivo do serviço inválido.'
        );
    }

    return Object.freeze({

        professionalId:
            professional.id.toLowerCase(),

        serviceId:
            service.id.toLowerCase(),

        serviceName:
            service.name,

        durationMinutes,

        bufferBeforeMinutes,

        bufferAfterMinutes,

        occupiedMinutes,

        price,

        customPriceApplied:
            association.customPrice !== null,

        customDurationApplied:
            association.customDurationMinutes !== null
    });
}

export function createBookingFingerprint(
    request: CreateBookingRequest
): string {

    const normalized =
        normalizeCreateBookingRequest(request);

    return JSON.stringify(normalized);
}

export function sameBookingCreationSession(
    first: BookingSessionSnapshot,
    second: BookingSessionSnapshot
): boolean {

    return first.tenantId === second.tenantId
        && first.userId === second.userId
        && first.role === second.role
        && first.generation === second.generation;
}

export function prepareBookingCreationAttempt(
    session: BookingSessionSnapshot,
    request: CreateBookingRequest,
    previous: BookingCreationAttempt | null = null,
    keyFactory: () => string =
        () => globalThis.crypto.randomUUID()
): BookingCreationAttempt {

    const normalized =
        normalizeCreateBookingRequest(request);

    const fingerprint: string =
        createBookingFingerprint(normalized);

    if (previous !== null) {

        if (
            !sameBookingCreationSession(
                session,
                previous.session
            )
        ) {
            throw new Error(
                'A sessão da tentativa anterior foi alterada.'
            );
        }

        if (previous.fingerprint !== fingerprint) {

            throw new Error(
                'Existe uma tentativa anterior não resolvida.'
            );
        }

        requireBookingIdempotencyKey(
            previous.idempotencyKey
        );

        return previous;
    }

    const idempotencyKey: string =
        requireBookingIdempotencyKey(
            keyFactory()
        );

    return Object.freeze({

        session:
            Object.freeze({ ...session }),

        request:
            normalized,

        fingerprint,

        idempotencyKey
    });
}
