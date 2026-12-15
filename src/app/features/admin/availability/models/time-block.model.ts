export interface TimeBlock {

    readonly id: string;

    readonly tenantId: string;

    readonly professionalId: string | null;

    readonly start: string;

    readonly end: string;

    readonly reason: string | null;

    readonly cancelledAt: string | null;

    readonly cancelledBy: string | null;
}

export type TimeBlockStatus =
    | 'SCHEDULED'
    | 'IN_PROGRESS'
    | 'ENDED'
    | 'CANCELLED';

export const TIME_BLOCK_STATUS_LABELS:
    Readonly<Record<TimeBlockStatus, string>> =
    Object.freeze({
        SCHEDULED: 'Programado',
        IN_PROGRESS: 'Em andamento',
        ENDED: 'Encerrado',
        CANCELLED: 'Cancelado'
    });

export function resolveTimeBlockStatus(
    block: TimeBlock,
    reference: number = Date.now()
): TimeBlockStatus {

    if (!Number.isFinite(reference)) {
        throw new Error('Data de referência inválida.');
    }

    if (block.cancelledAt !== null) {
        return 'CANCELLED';
    }

    const start: number = Date.parse(block.start);
    const end: number = Date.parse(block.end);

    if (
        !Number.isFinite(start)
        || !Number.isFinite(end)
        || start >= end
    ) {
        throw new Error('Período do bloqueio inválido.');
    }

    if (reference >= end) {
        return 'ENDED';
    }

    if (reference >= start) {
        return 'IN_PROGRESS';
    }

    return 'SCHEDULED';
}

export function canMutateTimeBlock(
    block: TimeBlock,
    reference: number = Date.now()
): boolean {

    return resolveTimeBlockStatus(
        block,
        reference
    ) === 'SCHEDULED';
}
