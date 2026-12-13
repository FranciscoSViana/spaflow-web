import {
    Injectable,
    inject
} from '@angular/core';

import {
    AuthService
} from '../../../core/auth/services/auth';

import {
    PlatformAccessContext
} from '../../access/models/access-context.model';

export interface PlatformAccessSessionSnapshot {

    readonly userId: string;

    readonly generation: number;
}

@Injectable({
    providedIn: 'root'
})
export class PlatformAccessSessionService {

    private readonly auth = inject(AuthService);

    readonly context: PlatformAccessContext = Object.freeze({
        authenticationContext: 'PLATFORM'
    });

    capture(): PlatformAccessSessionSnapshot | null {

        const user = this.auth.user('PLATFORM');

        if (
            !user
            || user.context !== 'PLATFORM'
            || !this.auth.isAuthenticated('PLATFORM')
            || !this.auth.hasRole(
                ['PLATFORM_OWNER'],
                'PLATFORM'
            )
        ) {
            return null;
        }

        return {
            userId: user.userId,

            generation: this.auth.generation('PLATFORM')
        };
    }

    isCurrent(
        snapshot: PlatformAccessSessionSnapshot | null
    ): boolean {

        if (!snapshot) {
            return false;
        }

        const current = this.capture();

        return current !== null
            && current.userId === snapshot.userId
            && current.generation === snapshot.generation;
    }

    isCurrentUser(userId: string): boolean {

        const current = this.capture();

        return current !== null
            && current.userId.toLowerCase()
            === userId.toLowerCase();
    }
}
