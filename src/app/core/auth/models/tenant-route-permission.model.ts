import {
    TenantPermissionCode
} from '../constants/tenant-permissions.constants';

export const TENANT_ROUTE_PERMISSION_DATA_KEY =
    'tenantPermission';

export type TenantRoutePermissionMode =
    'ALL' | 'ANY';

export interface TenantRoutePermission {

    readonly mode: TenantRoutePermissionMode;

    readonly permissions:
    readonly TenantPermissionCode[];
}

export interface TenantRoutePermissionEvaluator {

    hasAllPermissions(
        permissions: readonly string[]
    ): boolean;

    hasAnyPermission(
        permissions: readonly string[]
    ): boolean;
}
