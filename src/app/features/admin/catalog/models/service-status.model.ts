export type ServiceStatus =
    | 'ACTIVE'
    | 'INACTIVE';

export const SERVICE_STATUS_LABELS:
    Readonly<Record<ServiceStatus, string>> = Object.freeze({

        ACTIVE: 'Ativo',

        INACTIVE: 'Inativo'
    });

export function isServiceStatus(
    value: unknown
): value is ServiceStatus {

    return value === 'ACTIVE'
        || value === 'INACTIVE';
}
