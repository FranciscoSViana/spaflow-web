import { isOptionalRecordIdentity } from '../../../../shared/utils/record-identity.util';
import {
    PlatformTenantSummary
} from '../models/platform-tenant-summary.model';

import {
    PlatformAuditEvent,
    PlatformAuditSource
} from '../models/platform-audit-event.model';

import {
    PLATFORM_AUDIT_MAX_PAGE,
    PLATFORM_AUDIT_MAX_PAGE_SIZE,
    PLATFORM_AUDIT_MAX_PERIOD_DAYS,
    PlatformAuditQueryRequest
} from '../requests/platform-audit-query.request';

import {
    PlatformAuditPageResponse
} from '../responses/platform-audit-page.response';

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NIL_UUID =
    '00000000-0000-0000-0000-000000000000';

const ACTION_PATTERN =
    /^[A-Z0-9_]{1,100}$/;

const INSTANT_PATTERN =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;

const MAX_PERIOD_MS =
    PLATFORM_AUDIT_MAX_PERIOD_DAYS
    * 24
    * 60
    * 60
    * 1000;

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

export function isPlatformMonitoringUuid(
    value: unknown
): value is string {

    return typeof value === 'string'

        && UUID_PATTERN.test(value)

        && value.toLowerCase() !== NIL_UUID;
}

function isNullableUuid(
    value: unknown
): boolean {

    return value === null

        || isPlatformMonitoringUuid(value);
}

export function isPlatformAuditInstant(
    value: unknown
): value is string {

    if (
        typeof value !== 'string'

        || !INSTANT_PATTERN.test(value)
    ) {

        return false;
    }

    const timestamp = Date.parse(value);

    if (!Number.isFinite(timestamp)) {

        return false;
    }

    return new Date(timestamp)
        .toISOString()
        .substring(0, 19)

        === value.substring(0, 19);
}

function isSource(
    value: unknown
): value is PlatformAuditSource {

    return value === 'ACCESS'

        || value === 'SECURITY';
}

function isAction(
    value: unknown
): value is string {

    return typeof value === 'string'

        && ACTION_PATTERN.test(value);
}

export function isPlatformTenantSummary(
    value: unknown
): value is PlatformTenantSummary {

    if (!isRecord(value)) {

        return false;
    }

    const {
        total,
        trial,
        active,
        suspended,
        cancelled
    } = value;

    if (
        !isCount(total)

        || !isCount(trial)

        || !isCount(active)

        || !isCount(suspended)

        || !isCount(cancelled)
    ) {

        return false;
    }

    const calculated =
        trial
        + active
        + suspended
        + cancelled;

    return Number.isSafeInteger(calculated)

        && calculated === total;
}

export function isPlatformAuditQuery(
    value: unknown
): value is PlatformAuditQueryRequest {

    if (!isRecord(value)) {

        return false;
    }

    const {
        from,
        to,
        source,
        tenantId,
        actorUserId,
        action,
        page,
        size
    } = value;

    if (
        !isPlatformAuditInstant(from)

        || !isPlatformAuditInstant(to)

        || !isCount(page)

        || page > PLATFORM_AUDIT_MAX_PAGE

        || !isCount(size)

        || size < 1

        || size > PLATFORM_AUDIT_MAX_PAGE_SIZE
    ) {

        return false;
    }

    const duration =
        Date.parse(to) - Date.parse(from);

    if (
        duration <= 0

        || duration > MAX_PERIOD_MS
    ) {

        return false;
    }

    return (

        source === undefined
        || isSource(source)

    ) && (

            tenantId === undefined
            || isPlatformMonitoringUuid(tenantId)

        ) && (

            actorUserId === undefined
            || isPlatformMonitoringUuid(actorUserId)

        ) && (

            action === undefined
            || isAction(action)
        );
}

export function isPlatformAuditEvent(
    value: unknown
): value is PlatformAuditEvent {

    if (!isRecord(value)) {

        return false;
    }

    if (
        !isPlatformMonitoringUuid(value['id'])
        || !isOptionalRecordIdentity(value['actorIdentity'])
        || !isOptionalRecordIdentity(value['targetIdentity'])
        || !isOptionalRecordIdentity(value['tenantIdentity'])
        || (value['actorUserId'] === null && value['actorIdentity'] != null)
        || (value['targetUserId'] === null && value['targetIdentity'] != null)
        || (value['tenantId'] === null && value['tenantIdentity'] != null)
        || !isSource(value['source'])

        || !isNullableUuid(value['actorUserId'])

        || !isNullableUuid(value['targetUserId'])

        || !isNullableUuid(value['tenantId'])

        || !isAction(value['action'])

        || !isPlatformAuditInstant(value['createdAt'])
    ) {

        return false;
    }

    if (value['source'] === 'ACCESS') {

        return value['outcome'] === null;
    }

    return value['targetUserId'] === null

        && (

            value['outcome'] === 'SUCCESS'

            || value['outcome'] === 'FAILURE'
        );
}

function matchesUuid(
    expected: string | undefined,
    actual: string | null
): boolean {

    return expected === undefined

        || (

            actual !== null

            && actual.toLowerCase()
            === expected.toLowerCase()
        );
}

function matchesQuery(
    event: PlatformAuditEvent,
    query: PlatformAuditQueryRequest
): boolean {

    const timestamp =
        Date.parse(event.createdAt);

    return timestamp >= Date.parse(query.from)

        && timestamp < Date.parse(query.to)

        && (

            query.source === undefined

            || event.source === query.source
        )

        && (

            query.action === undefined

            || event.action === query.action
        )

        && matchesUuid(
            query.tenantId,
            event.tenantId
        )

        && matchesUuid(
            query.actorUserId,
            event.actorUserId
        );
}

export function isPlatformAuditPage(
    value: unknown,
    query: PlatformAuditQueryRequest
): value is PlatformAuditPageResponse {

    if (
        !isRecord(value)

        || !isPlatformAuditQuery(query)
    ) {

        return false;
    }

    const {
        content,
        page,
        size,
        totalElements,
        totalPages
    } = value;

    if (
        !Array.isArray(content)

        || page !== query.page

        || size !== query.size

        || !isCount(totalElements)

        || !isCount(totalPages)

        || totalPages !== Math.ceil(
            totalElements / query.size
        )
    ) {

        return false;
    }

    const offset =
        query.page * query.size;

    const expectedLength = Math.max(
        0,
        Math.min(
            query.size,
            totalElements - offset
        )
    );

    if (content.length !== expectedLength) {

        return false;
    }

    const identifiers = new Set<string>();

    let previousTimestamp =
        Number.POSITIVE_INFINITY;

    for (const event of content) {

        if (
            !isPlatformAuditEvent(event)

            || !matchesQuery(event, query)
        ) {

            return false;
        }

        const key =
            `${event.source}:${event.id.toLowerCase()}`;

        if (identifiers.has(key)) {

            return false;
        }

        identifiers.add(key);

        const timestamp =
            Date.parse(event.createdAt);

        if (timestamp > previousTimestamp) {

            return false;
        }

        previousTimestamp = timestamp;
    }

    return true;
}
