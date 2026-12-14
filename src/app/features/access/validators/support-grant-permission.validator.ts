import {
    MAX_SUPPORT_GRANT_PERMISSION_CODE_LENGTH,
    MAX_SUPPORT_GRANT_PERMISSIONS,
    MIN_SUPPORT_GRANT_PERMISSIONS,
    SupportGrantPermission,
    SupportGrantPermissionCatalog
} from '../models/support-grant-permission.model';

import {
    isAccessRecord
} from './access-request.validator';

export function isSupportGrantPermissionCode(
    value: unknown
): value is string {

    return typeof value === 'string'

        && value.startsWith('tenant.')

        && value.length > 'tenant.'.length

        && value.length
        <= MAX_SUPPORT_GRANT_PERMISSION_CODE_LENGTH

        && value === value.trim()

        && !/[\s\u0000-\u001f\u007f]/u.test(value);
}

function hasValidPermissionCodes(
    value: unknown,
    minimum: number,
    maximum: number
): value is readonly string[] {

    if (
        !Array.isArray(value)

        || value.length < minimum

        || value.length > maximum
    ) {

        return false;
    }

    const uniqueCodes = new Set<string>();

    for (const code of value) {

        if (
            !isSupportGrantPermissionCode(code)

            || uniqueCodes.has(code)
        ) {

            return false;
        }

        uniqueCodes.add(code);
    }

    return true;
}

export function isSupportGrantPermissionSelection(
    value: unknown
): value is readonly string[] {

    return hasValidPermissionCodes(
        value,
        MIN_SUPPORT_GRANT_PERMISSIONS,
        MAX_SUPPORT_GRANT_PERMISSIONS
    );
}

export function isHistoricalSupportGrantPermissionCodes(
    value: unknown
): value is readonly string[] {

    return hasValidPermissionCodes(
        value,
        0,
        Number.MAX_SAFE_INTEGER
    );
}

export function normalizeSupportGrantPermissionSelection(
    value: unknown
): readonly string[] {

    if (!isSupportGrantPermissionSelection(value)) {

        throw new TypeError(
            'Seleção de permissões de suporte inválida.'
        );
    }

    return Object.freeze(
        [...value].sort()
    );
}

export function isSupportGrantPermission(
    value: unknown
): value is SupportGrantPermission {

    return isAccessRecord(value)

        && isSupportGrantPermissionCode(
            value['code']
        )

        && typeof value['description'] === 'string'

        && value['description'].trim().length > 0;
}

export function isSupportGrantPermissionCatalog(
    value: unknown
): value is SupportGrantPermissionCatalog {

    if (!Array.isArray(value)) {

        return false;
    }

    const uniqueCodes = new Set<string>();

    for (const permission of value) {

        if (
            !isSupportGrantPermission(permission)

            || uniqueCodes.has(permission.code)
        ) {

            return false;
        }

        uniqueCodes.add(permission.code);
    }

    return true;
}

export function normalizeSupportGrantPermissionCatalog(
    value: unknown
): SupportGrantPermissionCatalog {

    if (!isSupportGrantPermissionCatalog(value)) {

        throw new TypeError(
            'Catálogo de permissões de suporte inválido.'
        );
    }

    const permissions = value.map(permission =>

        Object.freeze({

            code: permission.code,

            description: permission.description
        })
    );

    permissions.sort((first, second) => {

        if (first.code < second.code) {

            return -1;
        }

        if (first.code > second.code) {

            return 1;
        }

        return 0;
    });

    return Object.freeze(permissions);
}

export function isSupportGrantSelectionAllowed(
    selection: unknown,
    catalog: unknown
): boolean {

    if (
        !isSupportGrantPermissionSelection(selection)

        || !isSupportGrantPermissionCatalog(catalog)
    ) {

        return false;
    }

    const allowedCodes = new Set(

        catalog.map(permission => permission.code)
    );

    return selection.every(

        code => allowedCodes.has(code)
    );
}

export function haveSameSupportGrantPermissionCodes(
    first: unknown,
    second: unknown
): boolean {

    if (
        !isHistoricalSupportGrantPermissionCodes(first)

        || !isHistoricalSupportGrantPermissionCodes(second)

        || first.length !== second.length
    ) {

        return false;
    }

    const secondCodes = new Set(second);

    return first.every(

        code => secondCodes.has(code)
    );
}
