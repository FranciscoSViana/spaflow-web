import {
    isCatalogRecord,
    isCatalogUuid
} from '../../catalog/validators/catalog-response.validator';

import {
    isAvailabilityDay
} from '../models/availability-day.model';

import {
    WeeklyHours
} from '../models/weekly-hours.model';

import {
    TimeBlock
} from '../models/time-block.model';

import {
    AvailableSlot
} from '../models/available-slot.model';

import {
    AVAILABILITY_POLICY
} from '../models/availability-policy.model';

import {
    compareAvailabilityLocalTimes,
    isAvailabilityInstant,
    isAvailabilityLocalTime,
    isAvailabilityOffsetDateTime
} from '../utils/availability-date.util';

function sameUuid(
    first: string,
    second: string
): boolean {

    return first.toLowerCase() === second.toLowerCase();
}

function isNullableUuid(
    value: unknown
): value is string | null {

    return value === null || isCatalogUuid(value);
}

function matchesProfessional(
    actual: string | null,
    expected: string | null
): boolean {

    if (actual === null || expected === null) {
        return actual === expected;
    }

    return sameUuid(actual, expected);
}

function requireExpectedTenant(
    actual: string,
    expected: string
): void {

    if (
        !isCatalogUuid(expected)
        || !sameUuid(actual, expected)
    ) {
        throw new Error('Resposta incompatível com o tenant autenticado.');
    }
}

export function isWeeklyHours(
    value: unknown
): value is WeeklyHours {

    if (!isCatalogRecord(value)) {
        return false;
    }

    const start: unknown = value['start'];
    const end: unknown = value['end'];

    return isCatalogUuid(value['id'])
        && isCatalogUuid(value['tenantId'])
        && isNullableUuid(value['professionalId'])
        && isAvailabilityDay(value['dayOfWeek'])
        && isAvailabilityLocalTime(start)
        && isAvailabilityLocalTime(end)
        && compareAvailabilityLocalTimes(start, end) < 0;
}

export function normalizeWeeklyHours(
    value: unknown,
    expectedTenantId: string,
    expectedId?: string
): WeeklyHours {

    if (!isWeeklyHours(value)) {
        throw new Error('Resposta de horário semanal inválida.');
    }

    requireExpectedTenant(
        value.tenantId,
        expectedTenantId
    );

    if (
        expectedId !== undefined
        && !sameUuid(value.id, expectedId)
    ) {
        throw new Error('Identificador de horário semanal inconsistente.');
    }

    return Object.freeze({

        id: value.id,

        tenantId: value.tenantId,

        professionalId: value.professionalId,

        dayOfWeek: value.dayOfWeek,

        start: value.start,

        end: value.end

    });
}

export function normalizeWeeklyHoursList(
    value: unknown,
    expectedTenantId: string,
    expectedProfessionalId: string | null
): readonly WeeklyHours[] {

    if (!Array.isArray(value)) {
        throw new Error('Lista de horários semanais inválida.');
    }

    if (
        !isCatalogUuid(expectedTenantId)
        || !isNullableUuid(expectedProfessionalId)
    ) {
        throw new Error('Contexto de disponibilidade inválido.');
    }

    const identifiers: Set<string> =
        new Set<string>();

    const result: WeeklyHours[] =
        value.map((item: unknown): WeeklyHours => {

            const hours: WeeklyHours =
                normalizeWeeklyHours(
                    item,
                    expectedTenantId
                );

            if (
                !matchesProfessional(
                    hours.professionalId,
                    expectedProfessionalId
                )
            ) {
                throw new Error('Profissional do horário semanal inconsistente.');
            }

            const id: string =
                hours.id.toLowerCase();

            if (identifiers.has(id)) {
                throw new Error('Horário semanal duplicado na resposta.');
            }

            identifiers.add(id);

            return hours;
        });

    return Object.freeze(result);
}

export function isTimeBlock(
    value: unknown
): value is TimeBlock {

    if (!isCatalogRecord(value)) {
        return false;
    }

    const start: unknown = value['start'];
    const end: unknown = value['end'];
    const reason: unknown = value['reason'];
    const cancelledAt: unknown = value['cancelledAt'];
    const cancelledBy: unknown = value['cancelledBy'];

    const validReason: boolean =
        reason === null
        || (
            typeof reason === 'string'
            && reason.length <=
            AVAILABILITY_POLICY.MAX_BLOCK_REASON_LENGTH
        );

    const validCancellation: boolean =
        (
            cancelledAt === null
            && cancelledBy === null
        )
        || (
            isAvailabilityInstant(cancelledAt)
            && isCatalogUuid(cancelledBy)
        );

    return isCatalogUuid(value['id'])
        && isCatalogUuid(value['tenantId'])
        && isNullableUuid(value['professionalId'])
        && isAvailabilityInstant(start)
        && isAvailabilityInstant(end)
        && Date.parse(start) < Date.parse(end)
        && validReason
        && validCancellation;
}

export function normalizeTimeBlock(
    value: unknown,
    expectedTenantId: string,
    expectedId?: string
): TimeBlock {

    if (!isTimeBlock(value)) {
        throw new Error('Resposta de bloqueio inválida.');
    }

    requireExpectedTenant(
        value.tenantId,
        expectedTenantId
    );

    if (
        expectedId !== undefined
        && !sameUuid(value.id, expectedId)
    ) {
        throw new Error('Identificador de bloqueio inconsistente.');
    }

    return Object.freeze({

        id: value.id,

        tenantId: value.tenantId,

        professionalId: value.professionalId,

        start: value.start,

        end: value.end,

        reason: value.reason,

        cancelledAt: value.cancelledAt,

        cancelledBy: value.cancelledBy

    });
}

export function normalizeTimeBlockList(
    value: unknown,
    expectedTenantId: string,
    expectedProfessionalId: string | null
): readonly TimeBlock[] {

    if (!Array.isArray(value)) {
        throw new Error('Lista de bloqueios inválida.');
    }

    if (
        !isCatalogUuid(expectedTenantId)
        || !isNullableUuid(expectedProfessionalId)
    ) {
        throw new Error('Contexto de disponibilidade inválido.');
    }

    const identifiers: Set<string> =
        new Set<string>();

    const result: TimeBlock[] =
        value.map((item: unknown): TimeBlock => {

            const block: TimeBlock =
                normalizeTimeBlock(
                    item,
                    expectedTenantId
                );

            if (
                block.professionalId !== null
                && !matchesProfessional(
                    block.professionalId,
                    expectedProfessionalId
                )
            ) {
                throw new Error('Profissional do bloqueio inconsistente.');
            }

            if (
                block.cancelledAt !== null
                || block.cancelledBy !== null
            ) {
                throw new Error('Bloqueio cancelado na resposta de disponibilidade.');
            }

            const id: string =
                block.id.toLowerCase();

            if (identifiers.has(id)) {
                throw new Error('Bloqueio duplicado na resposta.');
            }

            identifiers.add(id);

            return block;
        });

    return Object.freeze(result);
}

export function isAvailableSlot(
    value: unknown
): value is AvailableSlot {

    if (!isCatalogRecord(value)) {
        return false;
    }

    const start: unknown = value['start'];
    const end: unknown = value['end'];

    return isAvailabilityOffsetDateTime(start)
        && isAvailabilityOffsetDateTime(end)
        && Date.parse(start) < Date.parse(end);
}

export function normalizeAvailableSlot(
    value: unknown
): AvailableSlot {

    if (!isAvailableSlot(value)) {
        throw new Error('Slot de disponibilidade inválido.');
    }

    return Object.freeze({

        start: value.start,

        end: value.end

    });
}

export function normalizeAvailableSlotList(
    value: unknown,
    expectedDurationMinutes: number
): readonly AvailableSlot[] {

    if (!Array.isArray(value)) {
        throw new Error('Lista de slots inválida.');
    }

    if (
        !Number.isSafeInteger(expectedDurationMinutes)
        || expectedDurationMinutes <
        AVAILABILITY_POLICY.MIN_DURATION_MINUTES
        || expectedDurationMinutes >
        AVAILABILITY_POLICY.MAX_DURATION_MINUTES
    ) {
        throw new Error('Duração esperada do slot inválida.');
    }

    const expectedDurationMilliseconds: number =
        expectedDurationMinutes * 60_000;

    let previousStart: number =
        Number.NEGATIVE_INFINITY;

    const result: AvailableSlot[] =
        value.map((item: unknown): AvailableSlot => {

            const slot: AvailableSlot =
                normalizeAvailableSlot(item);

            const start: number =
                Date.parse(slot.start);

            const end: number =
                Date.parse(slot.end);

            if (
                end - start !==
                expectedDurationMilliseconds
            ) {
                throw new Error('Duração do slot inconsistente.');
            }

            if (start <= previousStart) {
                throw new Error('Slots duplicados ou fora de ordem.');
            }

            previousStart = start;

            return slot;
        });

    return Object.freeze(result);
}
