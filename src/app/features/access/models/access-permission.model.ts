export type AccessPermissionScope =
    | 'PLATFORM'
    | 'TENANT';

export type AccessPermissionEffect =
    | 'ALLOW'
    | 'DENY';

export interface AccessPermission {

    readonly code: string;

    readonly description: string;

    readonly scope: AccessPermissionScope;
}

export interface AccessPermissionOverride {

    readonly permissionCode: string;

    readonly description: string;

    readonly effect: AccessPermissionEffect;
}
