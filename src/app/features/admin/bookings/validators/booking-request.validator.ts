import { normalizeBusinessRecordFilter } from '../../../../shared/utils/business-record-number.util';

import {
    isCatalogRecord,
    isCatalogUuid
} from '../../catalog/validators/catalog-response.validator';

import {
    isAvailabilityOffsetDateTime
} from '../../availability/utils/availability-date.util';

import {
    BookingStatus,
    isBookingStatus
} from '../models/booking-status.model';

import {
    BookingQueryRequest
} from '../requests/booking-query.request';

import {
    BookingPolicyOverrideRequest
} from '../requests/booking-policy-override.request';

import {
    CreateBookingRequest
} from '../requests/create-booking.request';

import {
    CancelBookingRequest
} from '../requests/cancel-booking.request';

import {
    RescheduleBookingRequest
} from '../requests/reschedule-booking.request';

export const BOOKING_REQUEST_LIMITS = Object.freeze({

    MAX_CUSTOMER_MESSAGE_LENGTH: 1000,

    MAX_REASON_LENGTH: 500,

    MAX_OVERRIDE_REASON_LENGTH: 500,

    MAX_IDEMPOTENCY_KEY_LENGTH: 128

} as const);

function requireRecord(
    value: unknown,
    allowedKeys: readonly string[]
): Record<string, unknown> {

    if (!isCatalogRecord(value)) {

        throw new Error(
            'Requisição de agendamento inválida.'
        );
    }

    for (const key of Object.keys(value)) {

        if (!allowedKeys.includes(key)) {

            throw new Error(
                'Campo não permitido na requisição de agendamento.'
            );
        }
    }

    return value;
}

export function requireBookingIdentifier(
    value: unknown
): string {

    if (!isCatalogUuid(value)) {

        throw new Error(
            'Identificador de agendamento inválido.'
        );
    }

    return value.toLowerCase();
}

function requireInstant(
    value: unknown
): string {

    if (!isAvailabilityOffsetDateTime(value)) {

        throw new Error(
            'Data e horário do agendamento inválidos.'
        );
    }

    return value;
}

function optionalText(
    value: unknown,
    maximumLength: number
): string | null {

    if (value === undefined || value === null) {

        return null;
    }

    if (
        typeof value !== 'string'
        || value.length > maximumLength
    ) {

        throw new Error(
            'Texto inválido na requisição de agendamento.'
        );
    }

    return value.trim().length === 0
        ? null
        : value;
}

function readPolicyOverride(
    value: Record<string, unknown>
): Required<BookingPolicyOverrideRequest> {

    const requested = value['overrideRequested'];

    if (
        requested !== undefined
        && typeof requested !== 'boolean'
    ) {

        throw new Error(
            'Solicitação de exceção administrativa inválida.'
        );
    }

    const overrideRequested: boolean =
        requested === true;

    const overrideReason: string | null =
        optionalText(
            value['overrideReason'],
            BOOKING_REQUEST_LIMITS.MAX_OVERRIDE_REASON_LENGTH
        );

    if (
        overrideRequested
        && overrideReason === null
    ) {

        throw new Error(
            'Justificativa da exceção administrativa obrigatória.'
        );
    }

    if (
        !overrideRequested
        && overrideReason !== null
    ) {

        throw new Error(
            'Justificativa informada sem solicitar exceção administrativa.'
        );
    }

    return Object.freeze({

        overrideRequested,

        overrideReason: overrideReason?.trim() ?? null

    });
}

export function normalizeBookingPolicyOverrideRequest(
    value: unknown = {}
): Required<BookingPolicyOverrideRequest> {

    const request = requireRecord(
        value,
        [
            'overrideRequested',
            'overrideReason'
        ]
    );

    return readPolicyOverride(request);
}

export function normalizeBookingQuery(
    value: unknown = {}
): BookingQueryRequest {

    const request = requireRecord(
        value,
        [
            'customerId',
            'professionalId',
            'customerRecordNumber',
            'professionalRecordNumber',
            'status',
            'from',
            'to'
        ]
    );

    const query: {
        customerId?: string;
        professionalId?: string;
        customerRecordNumber?: string;
        professionalRecordNumber?: string;
        status?: BookingStatus;
        from?: string;
        to?: string;
    } = {};

    const customerId = request['customerId'];

    const professionalId = request['professionalId'];

    for (const key of ['customerRecordNumber', 'professionalRecordNumber'] as const) {
        if (request[key] != null) {
            query[key] = normalizeBusinessRecordFilter(request[key]);
        }
    }
    if ((query.customerRecordNumber != null && customerId != null)
        || (query.professionalRecordNumber != null && professionalId != null)) {
        throw new Error('Utilize apenas um identificador por cadastro.');
    }

    const status = request['status'];

    const from = request['from'];

    const to = request['to'];

    if (
        customerId !== undefined
        && customerId !== null
    ) {

        query.customerId =
            requireBookingIdentifier(customerId);
    }

    if (
        professionalId !== undefined
        && professionalId !== null
    ) {

        query.professionalId =
            requireBookingIdentifier(professionalId);
    }

    if (
        status !== undefined
        && status !== null
    ) {

        if (!isBookingStatus(status)) {

            throw new Error(
                'Status de agendamento inválido.'
            );
        }

        query.status = status;
    }

    if (
        from !== undefined
        && from !== null
    ) {

        query.from = requireInstant(from);
    }

    if (
        to !== undefined
        && to !== null
    ) {

        query.to = requireInstant(to);
    }

    if (
        query.from !== undefined
        && query.to !== undefined
        && Date.parse(query.from) >= Date.parse(query.to)
    ) {

        throw new Error(
            'A data inicial deve ser anterior à data final.'
        );
    }

    return Object.freeze(query);
}

export function normalizeCreateBookingRequest(
    value: unknown
): CreateBookingRequest {

    const request = requireRecord(
        value,
        [
            'customerId',
            'professionalId',
            'serviceId',
            'start',
            'customerMessage',
            'overrideRequested',
            'overrideReason'
        ]
    );

    return Object.freeze({

        customerId:
            requireBookingIdentifier(
                request['customerId']
            ),

        professionalId:
            requireBookingIdentifier(
                request['professionalId']
            ),

        serviceId:
            requireBookingIdentifier(
                request['serviceId']
            ),

        start:
            requireInstant(
                request['start']
            ),

        customerMessage:
            optionalText(
                request['customerMessage'],
                BOOKING_REQUEST_LIMITS.MAX_CUSTOMER_MESSAGE_LENGTH
            ),

        ...readPolicyOverride(request)

    });
}

export function normalizeCancelBookingRequest(
    value: unknown = {}
): CancelBookingRequest {

    return normalizeBookingPolicyOverrideRequest(value);
}

export function normalizeRescheduleBookingRequest(
    value: unknown
): RescheduleBookingRequest {

    const request = requireRecord(
        value,
        [
            'start',
            'reason',
            'overrideRequested',
            'overrideReason'
        ]
    );

    return Object.freeze({

        start:
            requireInstant(
                request['start']
            ),

        reason:
            optionalText(
                request['reason'],
                BOOKING_REQUEST_LIMITS.MAX_REASON_LENGTH
            ),

        ...readPolicyOverride(request)

    });
}

export function requireBookingIdempotencyKey(
    value: unknown
): string {

    if (
        typeof value !== 'string'
        || value.length >
            BOOKING_REQUEST_LIMITS.MAX_IDEMPOTENCY_KEY_LENGTH
        || !/^[\x21-\x7E]+$/.test(value)
        || value.startsWith('public-booking:')
    ) {

        throw new Error(
            'Chave de idempotência de agendamento inválida.'
        );
    }

    return value;
}
