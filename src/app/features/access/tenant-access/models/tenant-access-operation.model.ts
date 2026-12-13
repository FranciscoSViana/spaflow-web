import {
    CreateAccessRoleRequest,
    ChangeAccessRolePermissionRequest,
    AssignAccessRoleRequest,
    SetAccessPermissionOverrideRequest
} from '../../requests/access-management.request';

import {
    TenantAccessSessionSnapshot
} from './tenant-access-session.model';

export type TenantAccessOperation =

    | {
        readonly type: 'CREATE_ROLE';

        readonly request: CreateAccessRoleRequest;
    }

    | {
        readonly type: 'CHANGE_ROLE_PERMISSION';

        readonly roleId: string;

        readonly request: ChangeAccessRolePermissionRequest;
    }

    | {
        readonly type: 'ASSIGN_USER_ROLE';

        readonly userId: string;

        readonly request: AssignAccessRoleRequest;
    }

    | {
        readonly type: 'REMOVE_USER_ROLE';

        readonly userId: string;

        readonly roleId: string;
    }

    | {
        readonly type: 'SET_PERMISSION_OVERRIDE';

        readonly userId: string;

        readonly request: SetAccessPermissionOverrideRequest;
    };

export type TenantAccessOperationStatus =

    | 'IDLE'

    | 'PENDING_CONFIRMATION'

    | 'EXECUTING'

    | 'SUCCEEDED'

    | 'FAILED'

    | 'UNCERTAIN';

export interface TenantAccessOperationConfirmation {

    readonly session: TenantAccessSessionSnapshot;

    readonly operation: TenantAccessOperation;
}

export interface TenantAccessOperationResult {

    readonly createdRoleId: string | null;
}
