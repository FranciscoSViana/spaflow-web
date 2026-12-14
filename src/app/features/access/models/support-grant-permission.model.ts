export interface SupportGrantPermission {

    readonly code: string;

    readonly description: string;
}

export type SupportGrantPermissionCatalog =
    readonly SupportGrantPermission[];

export const MIN_SUPPORT_GRANT_PERMISSIONS = 1;

export const MAX_SUPPORT_GRANT_PERMISSIONS = 50;

export const MAX_SUPPORT_GRANT_PERMISSION_CODE_LENGTH = 150;
