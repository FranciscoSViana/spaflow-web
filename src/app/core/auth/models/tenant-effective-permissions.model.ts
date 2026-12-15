export interface TenantEffectivePermissions {

    readonly userId: string;

    readonly tenantId: string;

    readonly permissions: readonly string[];
}
