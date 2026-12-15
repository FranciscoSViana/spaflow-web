import {
    OperationalDashboard
} from '../models/operational-dashboard.model';

import {
    OPERATIONAL_DASHBOARD_MAX_DAYS,
    OperationalDashboardQueryRequest
} from '../requests/operational-dashboard-query.request';

const DAY_MS = 86_400_000;

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NIL_UUID =
    '00000000-0000-0000-0000-000000000000';

const DATE_PATTERN =
    /^\d{4}-\d{2}-\d{2}$/;

const INSTANT_PATTERN =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;

function isRecord(
    value: unknown
): value is Record<string, unknown> {

    return typeof value === 'object'
        && value !== null
        && !Array.isArray(value);
}

function isCount(
    value: unknown
): value is number {

    return typeof value === 'number'
        && Number.isSafeInteger(value)
        && value >= 0;
}

function isPercentage(
    value: unknown
): value is number {

    return typeof value === 'number'
        && Number.isFinite(value)
        && value >= 0
        && value <= 100;
}

function isUuid(
    value: unknown
): value is string {

    return typeof value === 'string'
        && UUID_PATTERN.test(value)
        && value.toLowerCase() !== NIL_UUID;
}

function isDate(
    value: unknown
): value is string {

    if (
        typeof value !== 'string'
        || !DATE_PATTERN.test(value)
        || value.startsWith('0000')
    ) {

        return false;
    }

    const timestamp = Date.parse(
        `${value}T00:00:00Z`
    );

    return Number.isFinite(timestamp)

        && new Date(timestamp)
            .toISOString()
            .slice(0, 10) === value;
}

function isInstant(
    value: unknown
): value is string {

    if (
        typeof value !== 'string'
        || !INSTANT_PATTERN.test(value)
    ) {

        return false;
    }

    const timestamp = Date.parse(value);

    return Number.isFinite(timestamp)

        && new Date(timestamp)
            .toISOString()
            .slice(0, 19) === value.slice(0, 19);
}

function isTimezone(
    value: unknown
): value is string {

    if (
        typeof value !== 'string'
        || value.length === 0
        || value.length > 100
    ) {

        return false;
    }

    try {

        new Intl.DateTimeFormat(
            'pt-BR',
            {
                timeZone: value
            }
        );

        return true;

    } catch {

        return false;
    }
}

function matchesOptionalUuid(
    value: unknown,
    expected: string | undefined
): boolean {

    if (expected === undefined) {

        return value === null;
    }

    return isUuid(value)

        && value.toLowerCase()
        === expected.toLowerCase();
}

function matchesRate(
    rate: number,
    count: number,
    total: number
): boolean {

    const expected = total === 0

        ? 0

        : Math.round(
            (count / total) * 10_000
        ) / 100;

    return Math.abs(rate - expected) < 0.000001;
}

export function isOperationalDashboardQuery(
    value: unknown
): value is OperationalDashboardQueryRequest {

    if (
        !isRecord(value)
        || !isDate(value['from'])
        || !isDate(value['to'])
    ) {

        return false;
    }

    const from = Date.parse(
        `${value['from']}T00:00:00Z`
    );

    const to = Date.parse(
        `${value['to']}T00:00:00Z`
    );

    const days = (to - from) / DAY_MS + 1;

    return days >= 1

        && days <= OPERATIONAL_DASHBOARD_MAX_DAYS

        && (
            value['professionalId'] === undefined
            || isUuid(value['professionalId'])
        )

        && (
            value['serviceId'] === undefined
            || isUuid(value['serviceId'])
        );
}

export function isOperationalDashboard(
    value: unknown,
    query: OperationalDashboardQueryRequest
): value is OperationalDashboard {

    if (
        !isOperationalDashboardQuery(query)
        || !isRecord(value)
        || value['from'] !== query.from
        || value['to'] !== query.to
        || !isTimezone(value['timezone'])
        || !isInstant(value['generatedAt'])
        || !matchesOptionalUuid(
            value['professionalId'],
            query.professionalId
        )
        || !matchesOptionalUuid(
            value['serviceId'],
            query.serviceId
        )
    ) {

        return false;
    }

    const bookings = value['bookings'];

    if (!isRecord(bookings)) {

        return false;
    }

    const {
        total,
        pendingConfirmation,
        confirmed,
        completed,
        cancelled,
        noShow,
        expired,
        upcoming,
        completionRate,
        cancellationRate,
        noShowRate,
        expirationRate
    } = bookings;

    if (
        !isCount(total)
        || !isCount(pendingConfirmation)
        || !isCount(confirmed)
        || !isCount(completed)
        || !isCount(cancelled)
        || !isCount(noShow)
        || !isCount(expired)
        || !isCount(upcoming)
        || !isPercentage(completionRate)
        || !isPercentage(cancellationRate)
        || !isPercentage(noShowRate)
        || !isPercentage(expirationRate)
    ) {

        return false;
    }

    const calculatedTotal =

        pendingConfirmation

        + confirmed

        + completed

        + cancelled

        + noShow

        + expired;

    return Number.isSafeInteger(calculatedTotal)

        && total === calculatedTotal

        && upcoming <= confirmed

        && matchesRate(
            completionRate,
            completed,
            total
        )

        && matchesRate(
            cancellationRate,
            cancelled,
            total
        )

        && matchesRate(
            noShowRate,
            noShow,
            total
        )

        && matchesRate(
            expirationRate,
            expired,
            total
        );
}
