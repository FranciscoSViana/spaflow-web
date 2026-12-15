import { HttpErrorResponse } from '@angular/common/http';

export function resolveCatalogError(
    error: unknown,
    fallback = 'Não foi possível concluir a operação.'
): string {

    if (!(error instanceof HttpErrorResponse)) {

        return fallback;
    }

    switch (error.status) {

        case 0:
            return 'Não foi possível conectar ao servidor.';

        case 400:
            return 'Os dados informados são inválidos. Verifique os campos.';

        case 401:
            return 'Sua sessão expirou. Entre novamente.';

        case 403:
            return 'Você não possui permissão para realizar esta operação.';

        case 404:
            return 'O registro solicitado não foi encontrado.';

        case 409:
            return 'A operação não pode ser realizada devido a um conflito com os dados existentes.';

        case 422:
            return 'A operação não atende às regras de negócio.';

        case 429:
            return 'Muitas solicitações. Aguarde antes de tentar novamente.';

        default:
            return fallback;
    }
}
