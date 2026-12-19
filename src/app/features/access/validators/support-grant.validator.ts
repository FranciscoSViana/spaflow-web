import { isOptionalRecordNumber, isOptionalRecordIdentity } from '../../../shared/utils/record-identity.util';
import {

    MAX_SUPPORT_GRANT_DURATION_HOURS,

    MAX_SUPPORT_GRANT_REASON_LENGTH,

    SupportGrant,

    SupportGrantStatus

} from '../models/support-grant.model';

import {

    CreateSupportGrantRequest,

    SupportGrantQueryRequest

} from '../requests/support-grant.request';

import {

    SupportGrantPageResponse

} from '../responses/support-grant.response';

import {

    isAccessPaginationRequest,

    isAccessRecord,

    isAccessUuid

} from './access-request.validator';

import {

    haveSameSupportGrantPermissionCodes,

    isHistoricalSupportGrantPermissionCodes,

    isSupportGrantPermissionSelection,

    normalizeSupportGrantPermissionSelection

} from './support-grant-permission.validator';

const MAX_DURATION_MS =

    MAX_SUPPORT_GRANT_DURATION_HOURS

    * 60

    * 60

    * 1000;

const UTC_INSTANT_PATTERN =

    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;

export function isSupportGrantStatus(
    value: unknown
): value is SupportGrantStatus {

    return value === 'ACTIVE'

        || value === 'EXPIRED'

        || value === 'REVOKED';
}

export function isSupportGrantInstant(
    value: unknown
): value is string {

    if (
        typeof value !== 'string'

        || !UTC_INSTANT_PATTERN.test(value)
    ) {

        return false;
    }

    const timestamp = Date.parse(value);

    if (!Number.isFinite(timestamp)) {

        return false;
    }

    const normalized = new Date(
        timestamp
    ).toISOString();

    return normalized.slice(0, 19)

        === value.slice(0, 19);
}

export function isCreateSupportGrantRequest(

    value: unknown,

    now: number = Date.now()

): value is CreateSupportGrantRequest {

    if (
        !isAccessRecord(value)

        || !Number.isFinite(now)

        || !isAccessUuid(value['userId'])

        || !isAccessUuid(value['tenantId'])

        || typeof value['reason'] !== 'string'

        || !isSupportGrantInstant(
            value['expiresAt']
        )

        || !isSupportGrantPermissionSelection(
            value['permissionCodes']
        )
    ) {

        return false;
    }

    const reason = value['reason'].trim();

    const expiresAt = Date.parse(
        value['expiresAt']
    );

    return reason.length > 0

        && value['reason'].length
        <= MAX_SUPPORT_GRANT_REASON_LENGTH

        && expiresAt > now

        && expiresAt <= now + MAX_DURATION_MS;
}

export function normalizeCreateSupportGrantRequest(

    value: CreateSupportGrantRequest,

    now: number = Date.now()

): CreateSupportGrantRequest {

    if (
        !isAccessRecord(value)

        || !isAccessUuid(value.userId)

        || !isAccessUuid(value.tenantId)

        || typeof value.reason !== 'string'

        || !isSupportGrantInstant(
            value.expiresAt
        )

        || !isSupportGrantPermissionSelection(
            value.permissionCodes
        )
    ) {

        throw new TypeError(
            'Concessão de suporte inválida.'
        );
    }

    const normalized: CreateSupportGrantRequest = {

        userId: value.userId.toLowerCase(),

        tenantId: value.tenantId.toLowerCase(),

        reason: value.reason.trim(),

        expiresAt: value.expiresAt,

        permissionCodes:
            normalizeSupportGrantPermissionSelection(
                value.permissionCodes
            )
    };

    if (
        !isCreateSupportGrantRequest(
            normalized,
            now
        )
    ) {

        throw new TypeError(
            'Justificativa ou validade da concessão inválida.'
        );
    }

    return Object.freeze(normalized);
}

export function isSupportGrantQueryRequest(
    value: unknown
): value is SupportGrantQueryRequest {

    if (
        !isAccessRecord(value)

        || !isAccessPaginationRequest(value)
    ) {

        return false;
    }

    return (

        value['userId'] === undefined

        || isAccessUuid(value['userId'])

    ) && (

            value['tenantId'] === undefined

            || isAccessUuid(value['tenantId'])

        ) && (

            value['status'] === undefined

            || isSupportGrantStatus(value['status'])
        );
}

export function isSupportGrant(
    value: unknown
): value is SupportGrant {

    if (
        !isAccessRecord(value)

        || !isAccessUuid(value['id'])
        || !isOptionalRecordNumber(value['recordNumber'])
        || !isOptionalRecordIdentity(value['userIdentity'])
        || !isOptionalRecordIdentity(value['tenantIdentity'])
        || !isOptionalRecordIdentity(value['grantedByIdentity'])
        || !isAccessUuid(value['userId'])

        || !isAccessUuid(value['tenantId'])

        || !isAccessUuid(value['grantedBy'])

        || typeof value['reason'] !== 'string'

        || value['reason'].trim().length === 0

        || value['reason'].length
        > MAX_SUPPORT_GRANT_REASON_LENGTH

        || !isSupportGrantInstant(
            value['createdAt']
        )

        || !isSupportGrantInstant(
            value['expiresAt']
        )

        || !isSupportGrantStatus(
            value['status']
        )

        || !isHistoricalSupportGrantPermissionCodes(
            value['permissionCodes']
        )
    ) {

        return false;
    }

    const createdAt = Date.parse(
        value['createdAt']
    );

    const expiresAt = Date.parse(
        value['expiresAt']
    );

    if (expiresAt <= createdAt) {

        return false;
    }

    /*
     * Concessões ativas precisam possuir pelo menos
     * uma permissão explicitamente concedida.
     *
     * Concessões históricas anteriores à V071 podem
     * possuir uma lista vazia de permissões.
     */
    if (
        value['status'] === 'ACTIVE'

        && value['permissionCodes'].length === 0
    ) {

        return false;
    }

    const revokedAt = value['revokedAt'];

    if (value['status'] === 'REVOKED') {

        return isSupportGrantInstant(revokedAt)

            && Date.parse(revokedAt)
            >= createdAt;
    }

    return revokedAt === null;
}

export function isCreatedSupportGrantResponse(

    value: unknown,

    expected: CreateSupportGrantRequest

): value is SupportGrant {

    if (
        !isSupportGrant(value)

        || !isAccessRecord(expected)

        || !isAccessUuid(expected.userId)

        || !isAccessUuid(expected.tenantId)

        || typeof expected.reason !== 'string'

        || !isSupportGrantInstant(
            expected.expiresAt
        )

        || !isSupportGrantPermissionSelection(
            expected.permissionCodes
        )
    ) {

        return false;
    }

    /*
     * Não revalidamos a validade da requisição
     * contra Date.now() neste momento.
     *
     * A resposta pode chegar depois da expiração
     * de uma concessão de curta duração.
     */
    return value.status !== 'REVOKED'

        && value.revokedAt === null

        && value.userId.toLowerCase()
        === expected.userId.toLowerCase()

        && value.tenantId.toLowerCase()
        === expected.tenantId.toLowerCase()

        && value.reason === expected.reason.trim()

        && Date.parse(value.expiresAt)
        === Date.parse(expected.expiresAt)

        && haveSameSupportGrantPermissionCodes(

            value.permissionCodes,

            expected.permissionCodes
        );
}

export function isSupportGrantPageResponse(

    value: unknown,

    expected: SupportGrantQueryRequest

): value is SupportGrantPageResponse {

    if (
        !isSupportGrantQueryRequest(expected)

        || !isAccessRecord(value)

        || !Array.isArray(value['content'])

        || value['page'] !== expected.page

        || value['size'] !== expected.size

        || typeof value['totalElements'] !== 'number'

        || !Number.isSafeInteger(
            value['totalElements']
        )

        || value['totalElements'] < 0

        || typeof value['totalPages'] !== 'number'

        || !Number.isSafeInteger(
            value['totalPages']
        )

        || value['totalPages'] < 0
    ) {

        return false;
    }

    const total = value['totalElements'];

    const expectedPages = Math.ceil(
        total / expected.size
    );

    if (
        value['totalPages'] !== expectedPages
    ) {

        return false;
    }

    const expectedLength = Math.min(

        expected.size,

        Math.max(

            0,

            total - expected.page * expected.size
        )
    );

    if (
        value['content'].length !== expectedLength
    ) {

        return false;
    }

    const identifiers = new Set<string>();

    for (const item of value['content']) {

        if (!isSupportGrant(item)) {

            return false;
        }

        const id = item.id.toLowerCase();

        if (identifiers.has(id)) {

            return false;
        }

        identifiers.add(id);

        if (
            expected.userId

            && item.userId.toLowerCase()

            !== expected.userId.toLowerCase()
        ) {

            return false;
        }

        if (
            expected.tenantId

            && item.tenantId.toLowerCase()

            !== expected.tenantId.toLowerCase()
        ) {

            return false;
        }

        /*
         * Uma concessão pode expirar entre
         * a consulta e a serialização da resposta.
         */
        if (
            expected.status

            && item.status !== expected.status

            && !(
                expected.status === 'ACTIVE'

                && item.status === 'EXPIRED'
            )
        ) {

            return false;
        }
    }

    return true;
}
