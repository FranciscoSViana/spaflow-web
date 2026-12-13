import {
    HttpErrorResponse
} from '@angular/common/http';

export interface PlatformHttpError {

    readonly message: string;

    readonly retryable: boolean;
}

export function resolvePlatformHttpError(
    error: unknown
): PlatformHttpError {

    if (!(error instanceof HttpErrorResponse)) {

        return {
            message: 'Não foi possível concluir a operação.',
            retryable: false
        };
    }

    switch (error.status) {

        case 0:
            return {
                message: 'Não foi possível conectar ao servidor. Verifique sua conexão.',
                retryable: true
            };

        case 400:
            return {
                message: 'A solicitação contém dados inválidos.',
                retryable: false
            };

        case 401:
            return {
                message: 'Não foi possível autenticar a solicitação. Verifique sua sessão.',
                retryable: false
            };

        case 403:
            return {
                message: 'Você não possui permissão para realizar esta operação.',
                retryable: false
            };

        case 404:
            return {
                message: 'O recurso solicitado não foi encontrado.',
                retryable: false
            };

        case 409:
            return {
                message: 'A operação apresenta um conflito com os dados existentes.',
                retryable: false
            };

        case 429:
            return {
                message: 'Muitas solicitações. Aguarde antes de tentar novamente.',
                retryable: true
            };

        default:

            if (error.status >= 500) {

                return {
                    message: 'O servidor está temporariamente indisponível. Tente novamente.',
                    retryable: true
                };
            }

            return {
                message: 'Não foi possível concluir a operação.',
                retryable: false
            };
    }
}
