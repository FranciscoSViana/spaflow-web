export interface TenantPermissionSession {

    readonly userId: string;

    readonly tenantId: string;

    readonly generation: number;
}

export function isSameTenantPermissionSession(
    first: TenantPermissionSession | null,
    second: TenantPermissionSession | null
): boolean {

    return first !== null
        && second !== null
        && first.userId === second.userId
        && first.tenantId === second.tenantId
        && first.generation === second.generation;
}
