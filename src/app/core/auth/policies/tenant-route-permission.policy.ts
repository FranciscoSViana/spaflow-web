import {
    ActivatedRouteSnapshot,
    Data
} from '@angular/router';

import {
    isKnownTenantPermission,
    TenantPermissionCode
} from '../constants/tenant-permissions.constants';

import {
    TENANT_ROUTE_PERMISSION_DATA_KEY,
    TenantRoutePermission,
    TenantRoutePermissionEvaluator,
    TenantRoutePermissionMode
} from '../models/tenant-route-permission.model';

export function normalizeTenantRoutePermission(
    value: unknown
): TenantRoutePermission | null {

    if (
        typeof value !== 'object'
        || value === null
        || Array.isArray(value)
    ) {

        return null;
    }

    const record =
        value as Record<string, unknown>;

    const mode = record['mode'];

    if (mode !== 'ALL' && mode !== 'ANY') {

        return null;
    }

    const permissions = record['permissions'];

    if (
        !Array.isArray(permissions)
        || permissions.length === 0
    ) {

        return null;
    }

    const values: unknown[] =
        Array.from(permissions);

    if (!values.every(isKnownTenantPermission)) {

        return null;
    }

    if (new Set(values).size !== values.length) {

        return null;
    }

    return Object.freeze({

        mode,

        permissions: Object.freeze(
            [...values]
        )
    });
}

export function tenantPermissionData(
    mode: TenantRoutePermissionMode,
    ...permissions: TenantPermissionCode[]
): Data {

    const requirement =
        normalizeTenantRoutePermission({

            mode,

            permissions
        });

    if (requirement === null) {

        throw new Error(
            'Configuração de permissões da rota inválida.'
        );
    }

    return Object.freeze({

        [TENANT_ROUTE_PERMISSION_DATA_KEY]:
            requirement
    });
}

export function resolveTenantRoutePermissions(
    route: ActivatedRouteSnapshot
): readonly TenantRoutePermission[] | null {

    const requirements:
        TenantRoutePermission[] = [];

    const ownData =
        route.routeConfig?.data;

    /*
     * Exige configuração explícita na rota
     * protegida, evitando autorização acidental
     * por metadados herdados.
     */
    if (
        !ownData
        || !Object.prototype.hasOwnProperty.call(
            ownData,
            TENANT_ROUTE_PERMISSION_DATA_KEY
        )
    ) {

        return null;
    }

    /*
     * As exigências dos ancestrais são
     * cumulativas. Uma rota filha não pode
     * substituir ou enfraquecer as exigências
     * de uma rota pai.
     */
    for (const ancestor of route.pathFromRoot) {

        const data =
            ancestor.routeConfig?.data;

        if (
            !data
            || !Object.prototype.hasOwnProperty.call(
                data,
                TENANT_ROUTE_PERMISSION_DATA_KEY
            )
        ) {

            continue;
        }

        const requirement =
            normalizeTenantRoutePermission(
                data[TENANT_ROUTE_PERMISSION_DATA_KEY]
            );

        if (requirement === null) {

            return null;
        }

        requirements.push(requirement);
    }

    if (requirements.length === 0) {

        return null;
    }

    return Object.freeze(requirements);
}

export function evaluateTenantRoutePermissions(
    requirements:
        readonly TenantRoutePermission[] | null,

    evaluator: TenantRoutePermissionEvaluator
): boolean {

    if (
        !Array.isArray(requirements)
        || requirements.length === 0
    ) {

        return false;
    }

    return Array.from(requirements).every(
        requirement => {

            const normalized =
                normalizeTenantRoutePermission(
                    requirement
                );

            if (normalized === null) {

                return false;
            }

            if (normalized.mode === 'ALL') {

                return evaluator.hasAllPermissions(
                    normalized.permissions
                ) === true;
            }

            return evaluator.hasAnyPermission(
                normalized.permissions
            ) === true;
        }
    );
}
