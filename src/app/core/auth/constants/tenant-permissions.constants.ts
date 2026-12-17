export const TENANT_PERMISSIONS = Object.freeze({

    DASHBOARD_OPERATIONAL_READ:
        'tenant.dashboard.operational.read',

    DASHBOARD_FINANCIAL_READ:
        'tenant.dashboard.financial.read',

    DASHBOARD_PERFORMANCE_READ:
        'tenant.dashboard.performance.read',

    SERVICES_READ:
        'tenant.services.read',

    SERVICES_MANAGE:
        'tenant.services.manage',

    PROFESSIONALS_READ:
        'tenant.professionals.read',

    PROFESSIONALS_MANAGE:
        'tenant.professionals.manage',

    AVAILABILITY_READ:
        'tenant.availability.read',

    AVAILABILITY_MANAGE:
        'tenant.availability.manage'

} as const);

export type TenantPermissionCode =
    typeof TENANT_PERMISSIONS[
    keyof typeof TENANT_PERMISSIONS
    ];

export const TENANT_PERMISSION_CODES:
    readonly TenantPermissionCode[] =
    Object.freeze(
        Object.values(TENANT_PERMISSIONS)
    );

const TENANT_PERMISSION_INDEX:
    ReadonlySet<string> =
    new Set<string>(TENANT_PERMISSION_CODES);

export function isKnownTenantPermission(
    value: unknown
): value is TenantPermissionCode {

    return typeof value === 'string'
        && TENANT_PERMISSION_INDEX.has(value);
}
