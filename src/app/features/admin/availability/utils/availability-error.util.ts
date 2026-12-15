import {
    HttpErrorResponse
} from '@angular/common/http';

const AVAILABILITY_ERROR_MESSAGES:
    Readonly<Record<string, string>> =
    Object.freeze({

        WEEKLY_HOURS_NOT_FOUND:
            'O horário semanal não foi encontrado.',

        WEEKLY_HOURS_OVERLAP:
            'Já existe um horário semanal sobreposto ao período informado.',

        TIME_BLOCK_NOT_FOUND:
            'O bloqueio não foi encontrado.',

        TIME_BLOCK_ALREADY_CANCELLED:
            'Este bloqueio já foi cancelado.',

        TIME_BLOCK_ALREADY_STARTED:
            'Não é possível alterar um bloqueio que já foi iniciado.',

        TIME_BLOCK_ALREADY_ENDED:
            'Não é possível alterar um bloqueio encerrado.'

    });

function resolveAvailabilityErrorCode(
    error: unknown
): string | null {

    if (
        typeof error !== 'object'
        || error === null
        || Array.isArray(error)
    ) {
        return null;
    }

    const record: Record<string, unknown> =
        error as Record<string, unknown>;

    return typeof record['code'] === 'string'
        ? record['code']
        : null;
}

export function resolveAvailabilityError(
    error: unknown,
    fallback: string =
        'Não foi possível concluir a operação de disponibilidade.'
): string {

    if (!(error instanceof HttpErrorResponse)) {
        return fallback;
    }

    switch (error.status) {

        case 0:
            return 'Não foi possível conectar ao servidor.';

        case 401:
            return 'Sua sessão expirou. Entre novamente.';

        case 403:
            return 'Você não possui permissão para realizar esta operação.';

        case 429:
            return 'Muitas solicitações. Aguarde antes de tentar novamente.';
    }

    const code: string | null =
        resolveAvailabilityErrorCode(error.error);

    if (
        (error.status === 404 || error.status === 409)
        && code !== null
        && Object.prototype.hasOwnProperty.call(
            AVAILABILITY_ERROR_MESSAGES,
            code
        )
    ) {
        return AVAILABILITY_ERROR_MESSAGES[code];
    }

    switch (error.status) {

        case 400:
        case 422:
            return 'Verifique os dados informados e tente novamente.';

        case 404:
            return 'O registro solicitado não foi encontrado.';

        case 409:
            return 'A operação conflita com a disponibilidade ou com agendamentos existentes.';

        case 500:
        case 502:
        case 503:
        case 504:
            return 'O serviço está temporariamente indisponível.';

        default:
            return fallback;
    }
}
