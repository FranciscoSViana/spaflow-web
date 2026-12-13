import {
    AccessUser
} from '../models/access-user.model';

import {
    AccessRole
} from '../models/access-role.model';

import {
    AccessPermission,
    AccessPermissionOverride
} from '../models/access-permission.model';

export interface AccessUserPageResponse {

    readonly content: readonly AccessUser[];

    readonly page: number;

    readonly size: number;

    readonly totalElements: number;

    readonly totalPages: number;
}

export interface AccessRolePermissionsResponse {

    readonly tenantId: string | null;

    readonly roleId: string;

    readonly permissions: readonly AccessPermission[];
}

export interface AccessUserRolesResponse {

    readonly tenantId: string;

    readonly userId: string;

    readonly roles: readonly AccessRole[];
}

export interface AccessUserPermissionsResponse {

    readonly tenantId: string;

    readonly userId: string;

    readonly assignedPermissions:
    readonly AccessPermission[];

    readonly overrides:
    readonly AccessPermissionOverride[];
}
