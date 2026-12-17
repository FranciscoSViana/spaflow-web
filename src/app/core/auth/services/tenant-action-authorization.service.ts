import {
    Injectable,
    computed,
    inject
} from '@angular/core';

import {
    AuthService
} from './auth';

import {
    TenantPermissionService
} from './tenant-permission.service';

import {
    TenantPermissionCode,
    isKnownTenantPermission
} from '../constants/tenant-permissions.constants';

import {
    TenantPermissionSession,
    isSameTenantPermissionSession
} from '../models/tenant-permission-session.model';

import {
    isTenantPermissionUuid
} from '../validators/tenant-permission-response.validator';

@Injectable()
export class TenantActionAuthorizationService {

    private readonly auth =
        inject(AuthService);

    private readonly permissions =
        inject(TenantPermissionService);

    private readonly initialSession:
        TenantPermissionSession | null =
        this.currentSession();

    readonly sessionValid = computed(() => {

        const current = this.currentSession();

        return this.initialSession !== null
            && current !== null
            && isSameTenantPermissionSession(
                this.initialSession,
                current
            );
    });

    readonly ready = computed(() =>

        this.sessionValid()
        && !this.auth.busy('TENANT')
        && this.permissions.ready()
    );

    canRead(
        permission: TenantPermissionCode
    ): boolean {

        return this.canExecute([permission]);
    }

    canManage(
        readPermission: TenantPermissionCode,
        managePermission: TenantPermissionCode
    ): boolean {

        return this.canExecute([
            readPermission,
            managePermission
        ]);
    }

    canExecute(
        requiredPermissions:
            readonly TenantPermissionCode[]
    ): boolean {

        if (!this.ready()) {
            return false;
        }

        if (
            !Array.isArray(requiredPermissions)
            || requiredPermissions.length === 0
        ) {
            return false;
        }

        const normalized =
            Array.from(requiredPermissions);

        if (
            !normalized.every(
                isKnownTenantPermission
            )
        ) {
            return false;
        }

        if (
            new Set(normalized).size
            !== normalized.length
        ) {
            return false;
        }

        return this.permissions.hasAllPermissions(
            normalized
        ) === true;
    }

    private currentSession():
        TenantPermissionSession | null {

        if (!this.auth.isAuthenticated('TENANT')) {
            return null;
        }

        const user = this.auth.user('TENANT');

        const generation =
            this.auth.generation('TENANT');

        if (
            !user
            || user.context !== 'TENANT'
            || !isTenantPermissionUuid(user.userId)
            || !isTenantPermissionUuid(user.tenantId)
            || !Number.isSafeInteger(generation)
            || generation < 0
        ) {
            return null;
        }

        return Object.freeze({

            userId: user.userId,
            tenantId: user.tenantId,
            generation
        });
    }
}
