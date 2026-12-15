import {
    TenantEffectivePermissions
} from './tenant-effective-permissions.model';

import {
    TenantPermissionSession
} from './tenant-permission-session.model';

export type TenantPermissionStatus =
    | 'idle'
    | 'loading'
    | 'ready'
    | 'error';

export type TenantPermissionState =
    | Readonly<{
        status: 'idle';
        session: null;
        data: null;
    }>
    | Readonly<{
        status: 'loading';
        session: TenantPermissionSession;
        data: null;
    }>
    | Readonly<{
        status: 'ready';
        session: TenantPermissionSession;
        data: TenantEffectivePermissions;
    }>
    | Readonly<{
        status: 'error';
        session: TenantPermissionSession;
        data: null;
    }>;

export const INITIAL_TENANT_PERMISSION_STATE:
    TenantPermissionState = Object.freeze({
        status: 'idle',
        session: null,
        data: null
    });
