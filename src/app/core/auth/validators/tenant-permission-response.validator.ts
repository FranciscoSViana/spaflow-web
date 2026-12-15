import {
    TenantEffectivePermissions
} from '../models/tenant-effective-permissions.model';

import {
    TenantPermissionSession
} from '../models/tenant-permission-session.model';

const UUID_PATTERN: RegExp =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const NIL_UUID: string =
    '00000000-0000-0000-0000-000000000000';

const PERMISSION_PATTERN: RegExp =
    /^tenant\.[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/;

const MAX_PERMISSION_LENGTH: number = 150;

function isRecord(
    value: unknown
): value is Record<string, unknown> {

    return typeof value === 'object'
        && value !== null
        && !Array.isArray(value);
}

export function isTenantPermissionUuid(
    value: unknown
): value is string {

    return typeof value === 'string'
        && value.trim() === value
        && UUID_PATTERN.test(value)
        && value !== NIL_UUID;
}

export function isTenantPermissionCode(
    value: unknown
): value is string {

    return typeof value === 'string'
        && value.length <= MAX_PERMISSION_LENGTH
        && value.trim() === value
        && PERMISSION_PATTERN.test(value);
}

export function normalizeTenantEffectivePermissions(
    value: unknown,
    session: TenantPermissionSession
): TenantEffectivePermissions {

    if (!isRecord(value)) {
        throw invalidResponse();
    }

    const userId: unknown = value['userId'];

    const tenantId: unknown = value['tenantId'];

    const permissions: unknown = value['permissions'];

    if (!isTenantPermissionUuid(userId)
        || !isTenantPermissionUuid(tenantId)) {

        throw invalidResponse();
    }

    if (userId !== session.userId
        || tenantId !== session.tenantId) {

        throw invalidResponse();
    }

    if (!Array.isArray(permissions)) {
        throw invalidResponse();
    }

    const normalized: string[] = [];

    const seen: Set<string> = new Set<string>();

    for (const permission of permissions) {

        if (!isTenantPermissionCode(permission)) {
            throw invalidResponse();
        }

        if (seen.has(permission)) {
            throw invalidResponse();
        }

        seen.add(permission);

        normalized.push(permission);
    }

    normalized.sort();

    return Object.freeze({
        userId,
        tenantId,
        permissions: Object.freeze(normalized)
    });
}

function invalidResponse(): Error {

    return new Error(
        'Resposta de permissões efetivas inválida.'
    );
}
