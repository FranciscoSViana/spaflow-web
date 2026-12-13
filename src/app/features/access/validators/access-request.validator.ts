import {
    PlatformAccessContext,
    TenantAccessContext
} from '../models/access-context.model';

import {
    AccessPaginationRequest,
    MAX_ACCESS_PAGE_NUMBER,
    MAX_ACCESS_PAGE_SIZE
} from '../requests/access-pagination.request';

import {
    AssignAccessRoleRequest,
    ChangeAccessRolePermissionRequest,
    CreateAccessRoleRequest,
    SetAccessPermissionOverrideRequest
} from '../requests/access-management.request';

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NIL_UUID =
    '00000000-0000-0000-0000-000000000000';

const ROLE_CODE_PATTERN =
    /^[A-Z][A-Z0-9_]{1,79}$/;

const PERMISSION_CODE_PATTERN =
    /^(platform|tenant)\.[a-z0-9_]+(?:\.[a-z0-9_]+)+$/;

export function isAccessRecord(
    value: unknown
): value is Record<string, unknown> {

    return typeof value === 'object'
        && value !== null
        && !Array.isArray(value);
}

export function isAccessUuid(
    value: unknown
): value is string {

    return typeof value === 'string'
        && value.length === 36
        && UUID_PATTERN.test(value)
        && value.toLowerCase() !== NIL_UUID;
}

export function isAccessRoleCode(
    value: unknown
): value is string {

    return typeof value === 'string'
        && ROLE_CODE_PATTERN.test(value)
        && value.trim() === value;
}

export function isAccessPermissionCode(
    value: unknown
): value is string {

    return typeof value === 'string'
        && value.length <= 100
        && value.trim() === value
        && PERMISSION_CODE_PATTERN.test(value);
}

export function isTenantPermissionCode(
    value: unknown
): value is string {

    return isAccessPermissionCode(value)
        && value.startsWith('tenant.');
}

export function isPlatformPermissionCode(
    value: unknown
): value is string {

    return isAccessPermissionCode(value)
        && value.startsWith('platform.');
}

export function isPlatformAccessContext(
    value: unknown
): value is PlatformAccessContext {

    return isAccessRecord(value)
        && value['authenticationContext'] === 'PLATFORM'
        && !('tenantId' in value);
}

export function isTenantAccessContext(
    value: unknown
): value is TenantAccessContext {

    if (!isAccessRecord(value)) {
        return false;
    }

    const context = value['authenticationContext'];

    return (
        context === 'PLATFORM'
        || context === 'TENANT'
    )
        && isAccessUuid(value['tenantId']);
}

export function isAccessPaginationRequest(
    value: unknown
): value is AccessPaginationRequest {

    if (!isAccessRecord(value)) {
        return false;
    }

    const page = value['page'];

    const size = value['size'];

    return typeof page === 'number'
        && Number.isSafeInteger(page)
        && page >= 0
        && page <= MAX_ACCESS_PAGE_NUMBER
        && typeof size === 'number'
        && Number.isSafeInteger(size)
        && size >= 1
        && size <= MAX_ACCESS_PAGE_SIZE;
}

export function isCreateAccessRoleRequest(
    value: unknown
): value is CreateAccessRoleRequest {

    if (!isAccessRecord(value)) {
        return false;
    }

    const code = value['code'];

    const name = value['name'];

    return isAccessRoleCode(code)
        && typeof name === 'string'
        && name.trim().length > 0
        && name.length <= 120;
}

export function normalizeCreateAccessRoleRequest(
    value: CreateAccessRoleRequest
): CreateAccessRoleRequest {

    if (
        !isAccessRecord(value)
        || typeof value['code'] !== 'string'
        || typeof value['name'] !== 'string'
    ) {

        throw new TypeError(
            'Código ou nome do papel inválido.'
        );
    }

    const normalized: CreateAccessRoleRequest = {

        code: value.code.trim().toUpperCase(),

        name: value.name.trim()
    };

    if (!isCreateAccessRoleRequest(normalized)) {

        throw new TypeError(
            'Código ou nome do papel inválido.'
        );
    }

    return normalized;
}

export function isChangeAccessRolePermissionRequest(
    value: unknown
): value is ChangeAccessRolePermissionRequest {

    return isAccessRecord(value)
        && isTenantPermissionCode(value['permission'])
        && typeof value['enabled'] === 'boolean';
}

export function isAssignAccessRoleRequest(
    value: unknown
): value is AssignAccessRoleRequest {

    return isAccessRecord(value)
        && isAccessUuid(value['roleId']);
}

export function isSetAccessPermissionOverrideRequest(
    value: unknown
): value is SetAccessPermissionOverrideRequest {

    if (!isAccessRecord(value)) {
        return false;
    }

    const effect = value['effect'];

    return isTenantPermissionCode(value['permission'])
        && (
            effect === 'ALLOW'
            || effect === 'DENY'
        );
}
