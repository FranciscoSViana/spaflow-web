import {
    AuthService
} from '../../../../core/auth/services/auth';

import {
    isCatalogUuid
} from '../../catalog/validators/catalog-response.validator';

export interface AvailabilitySessionSnapshot {

    readonly tenantId: string;

    readonly userId: string;

    readonly generation: number;
}

export function requireAvailabilitySession(
    auth: AuthService
): AvailabilitySessionSnapshot {

    const user = auth.user('TENANT');

    if (
        !auth.isAuthenticated('TENANT')
        || user === null
        || user === undefined
        || !isCatalogUuid(user.tenantId)
        || !isCatalogUuid(user.userId)
    ) {
        throw new Error(
            'Sessão administrativa inválida.'
        );
    }

    return Object.freeze({

        tenantId: user.tenantId.toLowerCase(),

        userId: user.userId.toLowerCase(),

        generation: auth.generation('TENANT')

    });
}

export function assertAvailabilitySession(
    auth: AuthService,
    expected: AvailabilitySessionSnapshot
): void {

    const current: AvailabilitySessionSnapshot =
        requireAvailabilitySession(auth);

    if (
        current.tenantId !== expected.tenantId
        || current.userId !== expected.userId
        || current.generation !== expected.generation
    ) {
        throw new Error(
            'O contexto da sessão administrativa foi alterado.'
        );
    }
}
