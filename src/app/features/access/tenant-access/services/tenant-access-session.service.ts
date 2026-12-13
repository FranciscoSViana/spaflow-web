import {
    Injectable,
    inject
} from '@angular/core';

import {
    AuthService
} from '../../../../core/auth/services/auth';

import {
    AccessAuthenticationContext
} from '../../models/access-context.model';

import {
    isAccessUuid
} from '../../validators/access-request.validator';

import {
    TenantAccessSessionSnapshot
} from '../models/tenant-access-session.model';

@Injectable({
    providedIn: 'root'
})
export class TenantAccessSessionService {

    private readonly auth = inject(AuthService);

    capture(
        authenticationContext: AccessAuthenticationContext,
        tenantId: string
    ): TenantAccessSessionSnapshot | null {

        if (
            authenticationContext !== 'PLATFORM'
            && authenticationContext !== 'TENANT'
        ) {
            return null;
        }

        if (!isAccessUuid(tenantId)) {
            return null;
        }

        const normalizedTenantId = tenantId.toLowerCase();

        const user = this.auth.user(
            authenticationContext
        );

        if (
            !user
            || !user.userId
            || user.context !== authenticationContext
            || !this.auth.isAuthenticated(
                authenticationContext
            )
        ) {
            return null;
        }

        if (authenticationContext === 'PLATFORM') {

            if (
                !this.auth.hasRole(
                    ['PLATFORM_OWNER'],
                    'PLATFORM'
                )
            ) {
                return null;
            }

        } else {

            if (
                !this.auth.hasRole(
                    ['TENANT_OWNER'],
                    'TENANT'
                )
            ) {
                return null;
            }

            if (
                !isAccessUuid(user.tenantId)
                || user.tenantId.toLowerCase()
                !== normalizedTenantId
            ) {
                return null;
            }
        }

        return Object.freeze({

            context: Object.freeze({

                authenticationContext,

                tenantId: normalizedTenantId
            }),

            userId: user.userId,

            generation: this.auth.generation(
                authenticationContext
            )
        });
    }

    isCurrent(
        snapshot: TenantAccessSessionSnapshot | null
    ): boolean {

        if (!snapshot) {
            return false;
        }

        const current = this.capture(

            snapshot.context.authenticationContext,

            snapshot.context.tenantId
        );

        return this.sameSession(
            snapshot,
            current
        );
    }

    sameSession(
        first: TenantAccessSessionSnapshot | null,
        second: TenantAccessSessionSnapshot | null
    ): boolean {

        if (!first || !second) {
            return first === second;
        }

        return first.context.authenticationContext
            === second.context.authenticationContext

            && first.context.tenantId
            === second.context.tenantId

            && first.userId
            === second.userId

            && first.generation
            === second.generation;
    }

    isCurrentUser(
        snapshot: TenantAccessSessionSnapshot | null,
        userId: string
    ): boolean {

        if (
            !snapshot
            || !this.isCurrent(snapshot)
            || !isAccessUuid(userId)
        ) {
            return false;
        }

        return snapshot.userId.toLowerCase()
            === userId.toLowerCase();
    }
}
