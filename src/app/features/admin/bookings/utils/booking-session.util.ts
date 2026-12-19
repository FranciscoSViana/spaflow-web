import {
    AuthService
} from '../../../../core/auth/services/auth';

import {
    AuthenticationRole,
    CONTEXT_ROLES
} from '../../../../core/auth/models/auth';

import {
    isCatalogUuid
} from '../../catalog/validators/catalog-response.validator';

export interface BookingSessionSnapshot {

    readonly tenantId: string;

    readonly userId: string;

    readonly role: AuthenticationRole;

    readonly generation: number;
}

export function requireBookingSession(
    auth: AuthService
): BookingSessionSnapshot {

    const user = auth.user('TENANT');

    if (
        auth.busy('TENANT')
        || !auth.isAuthenticated('TENANT')
        || !user
        || user.context !== 'TENANT'
        || !CONTEXT_ROLES.TENANT.includes(user.role)
        || !isCatalogUuid(user.tenantId)
        || !isCatalogUuid(user.userId)
    ) {
        throw new Error(
            'Sessão administrativa inválida.'
        );
    }

    const generation: number =
        auth.generation('TENANT');

    if (
        !Number.isSafeInteger(generation)
        || generation < 0
    ) {
        throw new Error(
            'Geração da sessão administrativa inválida.'
        );
    }

    return Object.freeze({

        tenantId: user.tenantId.toLowerCase(),

        userId: user.userId.toLowerCase(),

        role: user.role,

        generation
    });
}

export function assertBookingSession(
    auth: AuthService,
    expected: BookingSessionSnapshot
): void {

    let current: BookingSessionSnapshot;

    try {

        current = requireBookingSession(auth);

    } catch {

        throw new Error(
            'O contexto da sessão de agendamentos foi alterado.'
        );
    }

    if (
        current.tenantId !== expected.tenantId
        || current.userId !== expected.userId
        || current.role !== expected.role
        || current.generation !== expected.generation
    ) {
        throw new Error(
            'O contexto da sessão de agendamentos foi alterado.'
        );
    }
}
