import {
    AccessPermissionEffect
} from '../models/access-permission.model';

export interface CreateAccessRoleRequest {

    readonly code: string;

    readonly name: string;
}

export interface ChangeAccessRolePermissionRequest {

    readonly permission: string;

    readonly enabled: boolean;
}

export interface AssignAccessRoleRequest {

    readonly roleId: string;
}

export interface SetAccessPermissionOverrideRequest {

    readonly permission: string;

    readonly effect: AccessPermissionEffect;
}
