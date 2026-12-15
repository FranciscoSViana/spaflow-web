import {
    Injectable,
    inject
} from '@angular/core';

import {
    AuthService
} from '../../../core/auth/services/auth';

import {
    CONTEXT_ROLES
} from '../../../core/auth/models/auth';

export interface TenantSessionSnapshot {

    readonly userId: string;

    readonly tenantId: string;

    readonly generation: number;
}

@Injectable({
    providedIn: 'root'
})
export class TenantSessionService {

    private readonly auth = inject(AuthService);

    capture(): TenantSessionSnapshot | null {

        const user = this.auth.user('TENANT');

        if (
            !user
            || !user.userId
            || !user.tenantId
            || user.context !== 'TENANT'
            || !this.auth.isAuthenticated('TENANT')
            || !this.auth.hasRole(
                CONTEXT_ROLES.TENANT,
                'TENANT'
            )
        ) {

            return null;
        }

        return Object.freeze({

            userId: user.userId,

            tenantId: user.tenantId,

            generation: this.auth.generation('TENANT')
        });
    }

    isCurrent(
        snapshot: TenantSessionSnapshot | null
    ): boolean {

        if (!snapshot) {

            return false;
        }

        const current = this.capture();

        return current !== null

            && current.userId === snapshot.userId

            && current.tenantId === snapshot.tenantId

            && current.generation === snapshot.generation;
    }
}
