import { isOptionalRecordNumber } from '../../../shared/utils/record-identity.util';
import {
    AccessMembershipStatus,
    AccessUser,
    AccessUserStatus
} from '../models/access-user.model';

import {
    AccessRole
} from '../models/access-role.model';

import {
    AccessPermission,
    AccessPermissionEffect,
    AccessPermissionOverride,
    AccessPermissionScope
} from '../models/access-permission.model';

import {
    AccessRolePermissionsResponse,
    AccessUserPageResponse,
    AccessUserPermissionsResponse,
    AccessUserRolesResponse
} from '../responses/access-query.response';

import {
    CreateAccessRoleResponse
} from '../responses/access-management.response';

import {
    isAccessPaginationRequest,
    isAccessPermissionCode,
    isAccessRecord,
    isAccessRoleCode,
    isAccessUuid,
    isTenantPermissionCode
} from './access-request.validator';

function isNonBlankString(
    value: unknown,
    maximumLength: number
): value is string {

    return typeof value === 'string'
        && value.trim().length > 0
        && value.length <= maximumLength;
}

function isNonNegativeSafeInteger(
    value: unknown
): value is number {

    return typeof value === 'number'
        && Number.isSafeInteger(value)
        && value >= 0;
}

function sameUuid(
    first: string,
    second: string
): boolean {

    return first.toLowerCase()
        === second.toLowerCase();
}

function matchesTenant(
    actual: string | null,
    expected: string | null
): boolean {

    if (actual === null || expected === null) {

        return actual === expected;
    }

    return sameUuid(actual, expected);
}

function hasUniqueValues<T>(
    values: readonly T[],
    key: (value: T) => string
): boolean {

    const identifiers = new Set<string>();

    for (const value of values) {

        const identifier = key(value);

        if (identifiers.has(identifier)) {

            return false;
        }

        identifiers.add(identifier);
    }

    return true;
}

function isAccessUserStatus(
    value: unknown
): value is AccessUserStatus {

    return value === 'ACTIVE'
        || value === 'BLOCKED'
        || value === 'DISABLED';
}

function isAccessMembershipStatus(
    value: unknown
): value is AccessMembershipStatus {

    return value === 'ACTIVE'
        || value === 'SUSPENDED'
        || value === 'REVOKED';
}

function isAccessPermissionScope(
    value: unknown
): value is AccessPermissionScope {

    return value === 'PLATFORM'
        || value === 'TENANT';
}

function isAccessPermissionEffect(
    value: unknown
): value is AccessPermissionEffect {

    return value === 'ALLOW'
        || value === 'DENY';
}

export function isAccessUser(
    value: unknown
): value is AccessUser {

    if (!isAccessRecord(value)) {

        return false;
    }

    return isAccessUuid(value['id'])
        && isOptionalRecordNumber(value['recordNumber'])
        && isNonBlankString(value['fullName'], 150)
        && isNonBlankString(value['email'], 254)
        && isAccessUserStatus(value['userStatus'])
        && typeof value['emailVerified'] === 'boolean'
        && isAccessMembershipStatus(
            value['membershipStatus']
        )
        && isAccessRoleCode(value['membershipRole']);
}

export function isAccessRole(
    value: unknown
): value is AccessRole {

    if (!isAccessRecord(value)) {

        return false;
    }

    const tenantId = value['tenantId'];

    return isAccessUuid(value['id'])
        && (
            tenantId === null
            || isAccessUuid(tenantId)
        )
        && isAccessRoleCode(value['code'])
        && isNonBlankString(value['displayName'], 120)
        && typeof value['systemRole'] === 'boolean'
        && typeof value['protectedRole'] === 'boolean';
}

export function isAccessPermission(
    value: unknown
): value is AccessPermission {

    if (!isAccessRecord(value)) {

        return false;
    }

    const code = value['code'];

    const scope = value['scope'];

    if (
        !isAccessPermissionCode(code)
        || !isAccessPermissionScope(scope)
        || !isNonBlankString(value['description'], 240)
    ) {

        return false;
    }

    return scope === 'PLATFORM'
        ? code.startsWith('platform.')
        : code.startsWith('tenant.');
}

export function isAccessPermissionOverride(
    value: unknown
): value is AccessPermissionOverride {

    return isAccessRecord(value)
        && isTenantPermissionCode(
            value['permissionCode']
        )
        && isNonBlankString(
            value['description'],
            240
        )
        && isAccessPermissionEffect(
            value['effect']
        );
}

export function isAccessRoleList(
    value: unknown,
    expectedTenantId: string | null
): value is readonly AccessRole[] {

    if (
        expectedTenantId !== null
        && !isAccessUuid(expectedTenantId)
    ) {

        return false;
    }

    if (
        !Array.isArray(value)
        || !value.every(isAccessRole)
    ) {

        return false;
    }

    const roles: readonly AccessRole[] = value;

    return roles.every(role =>
        matchesTenant(
            role.tenantId,
            expectedTenantId
        )
    )
        && hasUniqueValues(
            roles,
            role => role.id.toLowerCase()
        )
        && hasUniqueValues(
            roles,
            role => role.code
        );
}

export function isAccessPermissionList(
    value: unknown,
    expectedScope: AccessPermissionScope
): value is readonly AccessPermission[] {

    if (!isAccessPermissionScope(expectedScope)) {

        return false;
    }

    if (
        !Array.isArray(value)
        || !value.every(isAccessPermission)
    ) {

        return false;
    }

    const permissions:
        readonly AccessPermission[] = value;

    return permissions.every(permission =>
        permission.scope === expectedScope
    )
        && hasUniqueValues(
            permissions,
            permission => permission.code
        );
}

export function isAccessUserPageResponse(
    value: unknown,
    expectedPage: number,
    expectedSize: number
): value is AccessUserPageResponse {

    if (!isAccessRecord(value)) {

        return false;
    }

    if (!isAccessPaginationRequest({

        page: expectedPage,

        size: expectedSize
    })) {

        return false;
    }

    const content = value['content'];

    const page = value['page'];

    const size = value['size'];

    const totalElements = value['totalElements'];

    const totalPages = value['totalPages'];

    if (
        !Array.isArray(content)
        || !content.every(isAccessUser)
        || page !== expectedPage
        || size !== expectedSize
        || !isNonNegativeSafeInteger(totalElements)
        || !isNonNegativeSafeInteger(totalPages)
    ) {

        return false;
    }

    const expectedTotalPages =
        Math.ceil(totalElements / expectedSize);

    if (totalPages !== expectedTotalPages) {

        return false;
    }

    const offset =
        expectedPage * expectedSize;

    const expectedContentLength =
        Math.min(
            expectedSize,
            Math.max(0, totalElements - offset)
        );

    const users: readonly AccessUser[] = content;

    return users.length === expectedContentLength
        && hasUniqueValues(
            users,
            user => user.id.toLowerCase()
        );
}

export function isAccessRolePermissionsResponse(
    value: unknown,
    expectedTenantId: string | null,
    expectedRoleId: string
): value is AccessRolePermissionsResponse {

    if (
        !isAccessRecord(value)
        || !isAccessUuid(expectedRoleId)
    ) {

        return false;
    }

    if (
        expectedTenantId !== null
        && !isAccessUuid(expectedTenantId)
    ) {

        return false;
    }

    const tenantId = value['tenantId'];

    const roleId = value['roleId'];

    if (
        (
            tenantId !== null
            && !isAccessUuid(tenantId)
        )
        || !isAccessUuid(roleId)
    ) {

        return false;
    }

    const expectedScope: AccessPermissionScope =
        expectedTenantId === null
            ? 'PLATFORM'
            : 'TENANT';

    return matchesTenant(
        tenantId,
        expectedTenantId
    )
        && sameUuid(roleId, expectedRoleId)
        && isAccessPermissionList(
            value['permissions'],
            expectedScope
        );
}

export function isAccessUserRolesResponse(
    value: unknown,
    expectedTenantId: string,
    expectedUserId: string
): value is AccessUserRolesResponse {

    if (
        !isAccessRecord(value)
        || !isAccessUuid(expectedTenantId)
        || !isAccessUuid(expectedUserId)
    ) {

        return false;
    }

    const tenantId = value['tenantId'];

    const userId = value['userId'];

    return isAccessUuid(tenantId)
        && isAccessUuid(userId)
        && sameUuid(
            tenantId,
            expectedTenantId
        )
        && sameUuid(
            userId,
            expectedUserId
        )
        && isAccessRoleList(
            value['roles'],
            expectedTenantId
        );
}

export function isAccessUserPermissionsResponse(
    value: unknown,
    expectedTenantId: string,
    expectedUserId: string
): value is AccessUserPermissionsResponse {

    if (
        !isAccessRecord(value)
        || !isAccessUuid(expectedTenantId)
        || !isAccessUuid(expectedUserId)
    ) {

        return false;
    }

    const tenantId = value['tenantId'];

    const userId = value['userId'];

    const overrides = value['overrides'];

    if (
        !isAccessUuid(tenantId)
        || !isAccessUuid(userId)
        || !sameUuid(tenantId, expectedTenantId)
        || !sameUuid(userId, expectedUserId)
        || !isAccessPermissionList(
            value['assignedPermissions'],
            'TENANT'
        )
        || !Array.isArray(overrides)
        || !overrides.every(
            isAccessPermissionOverride
        )
    ) {

        return false;
    }

    const permissionOverrides:
        readonly AccessPermissionOverride[] = overrides;

    return hasUniqueValues(
        permissionOverrides,
        override => override.permissionCode
    );
}

export function isCreateAccessRoleResponse(
    value: unknown
): value is CreateAccessRoleResponse {

    return isAccessRecord(value)
        && isAccessUuid(value['id']);
}
