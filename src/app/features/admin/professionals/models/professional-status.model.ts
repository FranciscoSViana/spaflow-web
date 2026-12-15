export type ProfessionalStatus =
    | 'ACTIVE'
    | 'INACTIVE';

export const PROFESSIONAL_STATUS_LABELS:
    Readonly<Record<ProfessionalStatus, string>> =
    Object.freeze({
        ACTIVE: 'Ativo',
        INACTIVE: 'Inativo'
    });

export function isProfessionalStatus(
    value: unknown
): value is ProfessionalStatus {

    return value === 'ACTIVE'
        || value === 'INACTIVE';
}
