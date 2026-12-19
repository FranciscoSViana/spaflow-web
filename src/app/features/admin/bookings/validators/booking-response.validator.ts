import { BookingRescheduleHistory } from '../models/booking-reschedule-history.model';
import { isOptionalRecordNumber, isOptionalRecordIdentity, freezeRecordIdentity } from '../../../../shared/utils/record-identity.util';
import { isBusinessRecordNumber } from '../../../../shared/utils/business-record-number.util';

import {

    isCatalogRecord,

    isCatalogUuid,

    isCatalogInteger,

    isCatalogPrice

} from '../../catalog/validators/catalog-response.validator';

import {
    isAvailabilityInstant
} from '../../availability/utils/availability-date.util';

import {
    AVAILABILITY_POLICY
} from '../../availability/models/availability-policy.model';

import {
    Booking
} from '../models/booking.model';

import {
    isBookingStatus
} from '../models/booking-status.model';

import {

    BookingStatusHistory,

    isBookingActorType

} from '../models/booking-status-history.model';

import {
    BOOKING_REQUEST_LIMITS
} from './booking-request.validator';

function sameUuid(
    first: string,
    second: string
): boolean {

    return first.toLowerCase()
        === second.toLowerCase();
}

function requireExpectedIdentifier(
    actual: string,
    expected: string
): void {

    if (
        !isCatalogUuid(expected)
        || !sameUuid(actual, expected)
    ) {

        throw new Error(
            'Identificador incompatível com o contexto solicitado.'
        );
    }
}

function isNullableText(
    value: unknown,
    maximumLength: number
): value is string | null {

    return value === null
        || (
            typeof value === 'string'
            && value.length <= maximumLength
        );
}

function isNullableInstant(
    value: unknown
): value is string | null {

    return value === null
        || isAvailabilityInstant(value);
}

function isDuration(
    value: unknown
): value is number {

    return isCatalogInteger(
        value,
        AVAILABILITY_POLICY.MIN_DURATION_MINUTES
    ) && value <=
        AVAILABILITY_POLICY.MAX_DURATION_MINUTES;
}

function isBuffer(
    value: unknown
): value is number {

    return isCatalogInteger(
        value,
        AVAILABILITY_POLICY.MIN_BUFFER_MINUTES
    ) && value <=
        AVAILABILITY_POLICY.MAX_BUFFER_MINUTES;
}

function validBookingInterval(
    value: Record<string, unknown>
): boolean {

    const start = value['start'];

    const end = value['end'];

    const occupiedStart = value['occupiedStart'];

    const occupiedEnd = value['occupiedEnd'];

    if (
        !isAvailabilityInstant(start)

        || !isAvailabilityInstant(end)

        || !isAvailabilityInstant(occupiedStart)

        || !isAvailabilityInstant(occupiedEnd)
    ) {

        return false;
    }

    return Date.parse(start) < Date.parse(end)

        && Date.parse(occupiedStart)
            <= Date.parse(start)

        && Date.parse(occupiedEnd)
            >= Date.parse(end)

        && Date.parse(occupiedStart)
            < Date.parse(occupiedEnd);
}

export function isBooking(
    value: unknown
): value is Booking {

    if (!isCatalogRecord(value)) {

        return false;
    }

    const serviceName = value['serviceNameSnapshot'];

    return isCatalogUuid(value['id'])
        && (value['recordNumber'] === undefined || isBusinessRecordNumber(value['recordNumber']))

        && (value['customerRecordNumber'] == null || isBusinessRecordNumber(value['customerRecordNumber']))
        && (value['professionalRecordNumber'] == null || isBusinessRecordNumber(value['professionalRecordNumber']))
        && isCatalogUuid(value['tenantId'])

        && isCatalogUuid(value['customerId'])

        && isCatalogUuid(value['professionalId'])

        && isCatalogUuid(value['serviceId'])

        && validBookingInterval(value)

        && isBookingStatus(value['status'])

        && typeof serviceName === 'string'

        && serviceName.trim().length > 0

        && isDuration(
            value['durationMinutesSnapshot']
        )

        && isBuffer(
            value['bufferBeforeMinutesSnapshot']
        )

        && isBuffer(
            value['bufferAfterMinutesSnapshot']
        )

        && isCatalogPrice(
            value['priceSnapshot']
        )

        && isNullableText(
            value['customerMessage'],
            BOOKING_REQUEST_LIMITS.MAX_CUSTOMER_MESSAGE_LENGTH
        )

        && isNullableInstant(
            value['expiresAt']
        )

        && isAvailabilityInstant(
            value['createdAt']
        )

        && isAvailabilityInstant(
            value['updatedAt']
        )

        && isCatalogInteger(
            value['scheduleRevision']
        );
}

export function normalizeBooking(
    value: unknown,
    expectedTenantId: string,
    expectedBookingId?: string
): Booking {

    if (!isBooking(value)) {

        throw new Error(
            'Resposta de agendamento inválida.'
        );
    }

    requireExpectedIdentifier(
        value.tenantId,
        expectedTenantId
    );

    if (expectedBookingId !== undefined) {

        requireExpectedIdentifier(
            value.id,
            expectedBookingId
        );
    }

    return Object.freeze({

        id: value.id,
        ...(value.recordNumber === undefined ? {} : { recordNumber: value.recordNumber }),

        ...(value.customerRecordNumber === undefined ? {} : { customerRecordNumber: value.customerRecordNumber }),
        ...(value.professionalRecordNumber === undefined ? {} : { professionalRecordNumber: value.professionalRecordNumber }),
        tenantId: value.tenantId,

        customerId: value.customerId,

        professionalId: value.professionalId,

        serviceId: value.serviceId,

        start: value.start,

        end: value.end,

        occupiedStart: value.occupiedStart,

        occupiedEnd: value.occupiedEnd,

        status: value.status,

        serviceNameSnapshot:
            value.serviceNameSnapshot,

        durationMinutesSnapshot:
            value.durationMinutesSnapshot,

        bufferBeforeMinutesSnapshot:
            value.bufferBeforeMinutesSnapshot,

        bufferAfterMinutesSnapshot:
            value.bufferAfterMinutesSnapshot,

        priceSnapshot:
            value.priceSnapshot,

        customerMessage:
            value.customerMessage,

        expiresAt:
            value.expiresAt,

        createdAt:
            value.createdAt,

        updatedAt:
            value.updatedAt,

        scheduleRevision:
            value.scheduleRevision

    });
}

export function normalizeBookingList(
    value: unknown,
    expectedTenantId: string
): readonly Booking[] {

    if (
        !Array.isArray(value)
        || !isCatalogUuid(expectedTenantId)
    ) {

        throw new Error(
            'Lista de agendamentos inválida.'
        );
    }

    const identifiers =
        new Set<string>();

    const result = value.map(
        (item: unknown): Booking => {

            const booking = normalizeBooking(
                item,
                expectedTenantId
            );

            const id = booking.id.toLowerCase();

            if (identifiers.has(id)) {

                throw new Error(
                    'Agendamento duplicado na resposta.'
                );
            }

            identifiers.add(id);

            return booking;
        }
    );

    return Object.freeze(result);
}

function validOptionalBookingActorIdentity(value: Record<string, unknown>): boolean {
    const identity = value['actorIdentity'];
    return isOptionalRecordIdentity(identity)
        && (identity == null || value['actorType'] === 'ADMIN_USER' || value['actorType'] === 'PUBLIC_CUSTOMER');
}

function validActor(
    value: Record<string, unknown>
): boolean {

    const actorType = value['actorType'];

    const changedBy = value['changedBy'];

    const actorCustomerId = value['actorCustomerId'];

    if (!isBookingActorType(actorType)) {

        return false;
    }

    switch (actorType) {

        case 'ADMIN_USER':

            return isCatalogUuid(changedBy)
                && actorCustomerId === null;

        case 'PUBLIC_CUSTOMER':

            return changedBy === null
                && isCatalogUuid(actorCustomerId);

        case 'SYSTEM':

        case 'LEGACY_UNSPECIFIED':

            return changedBy === null
                && actorCustomerId === null;
    }
}

export function isBookingStatusHistory(
    value: unknown
): value is BookingStatusHistory {

    if (!isCatalogRecord(value)) {

        return false;
    }

    const previousStatus =
        value['previousStatus'];

    const newStatus =
        value['newStatus'];

    return isCatalogUuid(value['id'])

        && isCatalogUuid(value['tenantId'])

        && isCatalogUuid(value['bookingId'])

        && (
            previousStatus === null
            || isBookingStatus(previousStatus)
        )

        && isBookingStatus(newStatus)

        && previousStatus !== newStatus

        && isAvailabilityInstant(
            value['changedAt']
        )

        && isNullableText(
            value['reason'],
            BOOKING_REQUEST_LIMITS.MAX_REASON_LENGTH
        )

        && isOptionalRecordNumber(value['bookingRecordNumber'])
        && validOptionalBookingActorIdentity(value)
        && validActor(value);
}

export function normalizeBookingStatusHistory(
    value: unknown,
    expectedTenantId: string,
    expectedBookingId: string
): BookingStatusHistory {

    if (!isBookingStatusHistory(value)) {

        throw new Error(
            'Resposta de histórico de agendamento inválida.'
        );
    }

    requireExpectedIdentifier(
        value.tenantId,
        expectedTenantId
    );

    requireExpectedIdentifier(
        value.bookingId,
        expectedBookingId
    );

    return Object.freeze({

        id: value.id,

        tenantId: value.tenantId,

        bookingId: value.bookingId,

        previousStatus: value.previousStatus,

        newStatus: value.newStatus,

        changedBy: value.changedBy,

        reason: value.reason,

        changedAt: value.changedAt,

        actorType: value.actorType,

        actorCustomerId: value.actorCustomerId,
        ...(value.bookingRecordNumber !== undefined ? { bookingRecordNumber: value.bookingRecordNumber } : {}),
        ...(value.actorIdentity !== undefined ? { actorIdentity: freezeRecordIdentity(value.actorIdentity) } : {})

    });
}

export function normalizeBookingStatusHistoryList(
    value: unknown,
    expectedTenantId: string,
    expectedBookingId: string
): readonly BookingStatusHistory[] {

    if (

        !Array.isArray(value)

        || !isCatalogUuid(expectedTenantId)

        || !isCatalogUuid(expectedBookingId)
    ) {

        throw new Error(
            'Lista de histórico de agendamento inválida.'
        );
    }

    const identifiers =
        new Set<string>();

    const result = value.map(
        (item: unknown): BookingStatusHistory => {

            const history =
                normalizeBookingStatusHistory(
                    item,
                    expectedTenantId,
                    expectedBookingId
                );

            const id = history.id.toLowerCase();

            if (identifiers.has(id)) {

                throw new Error(
                    'Evento de histórico duplicado.'
                );
            }

            identifiers.add(id);

            return history;
        }
    );

    return Object.freeze(result);
}

/** Tenant scope is enforced by the server and the authenticated request session.
 * The reschedule DTO intentionally has no tenantId; verify the scoped booking and each event.
 */
export function isBookingRescheduleHistory(value: unknown): value is BookingRescheduleHistory {
    if (!isCatalogRecord(value)) { return false; }
    const previousStart = value['previousStart'];
    const previousEnd = value['previousEnd'];
    const newStart = value['newStart'];
    const newEnd = value['newEnd'];
    return isCatalogUuid(value['id'])
        && isCatalogUuid(value['bookingId'])
        && isAvailabilityInstant(previousStart)
        && isAvailabilityInstant(previousEnd)
        && isAvailabilityInstant(newStart)
        && isAvailabilityInstant(newEnd)
        && Date.parse(previousStart) < Date.parse(previousEnd)
        && Date.parse(newStart) < Date.parse(newEnd)
        && isAvailabilityInstant(value['changedAt'])
        && isNullableText(value['reason'], BOOKING_REQUEST_LIMITS.MAX_REASON_LENGTH)
        && isOptionalRecordNumber(value['bookingRecordNumber'])
        && validOptionalBookingActorIdentity(value)
        && validActor(value);
}

export function normalizeBookingRescheduleHistoryList(
    value: unknown, expectedBookingId: string
): readonly BookingRescheduleHistory[] {
    if (!Array.isArray(value) || !isCatalogUuid(expectedBookingId)) {
        throw new Error('Histórico de reagendamentos inválido.');
    }
    const seen = new Set<string>();
    return Object.freeze(value.map((event: unknown): BookingRescheduleHistory => {
        if (!isBookingRescheduleHistory(event)
            || event.bookingId.toLowerCase() !== expectedBookingId.toLowerCase()
            || seen.has(event.id.toLowerCase())) {
            throw new Error('Evento de reagendamento inconsistente.');
        }
        seen.add(event.id.toLowerCase());
        return Object.freeze({
            id: event.id, bookingId: event.bookingId,
            previousStart: event.previousStart, previousEnd: event.previousEnd,
            newStart: event.newStart, newEnd: event.newEnd,
            changedBy: event.changedBy, reason: event.reason, changedAt: event.changedAt,
            actorType: event.actorType, actorCustomerId: event.actorCustomerId,
            ...(event.bookingRecordNumber !== undefined ? { bookingRecordNumber: event.bookingRecordNumber } : {}),
            ...(event.actorIdentity !== undefined ? { actorIdentity: freezeRecordIdentity(event.actorIdentity) } : {})
        });
    }));
}
