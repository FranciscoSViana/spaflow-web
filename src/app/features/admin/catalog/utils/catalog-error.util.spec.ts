import { HttpErrorResponse } from '@angular/common/http';

import { resolveCatalogError } from './catalog-error.util';

describe('resolveCatalogError', () => {

    const scenarios = [

        [0, 'conectar'],

        [400, 'inválidos'],

        [401, 'sessão'],

        [403, 'permissão'],

        [404, 'encontrado'],

        [409, 'conflito'],

        [422, 'regras de negócio'],

        [429, 'solicitações']

    ] as const;

    for (const [status, expected] of scenarios) {

        it(`should handle HTTP ${status}`, () => {

            const error = new HttpErrorResponse({
                status
            });

            expect(
                resolveCatalogError(error)
            ).toContain(expected);
        });
    }

    it('should use fallback for internal errors', () => {

        const error = new HttpErrorResponse({

            status: 500,

            error: {
                message: 'Sensitive database information'
            }
        });

        expect(
            resolveCatalogError(error, 'Falha na operação.')
        ).toBe('Falha na operação.');
    });

    it('should handle unexpected errors', () => {

        expect(
            resolveCatalogError(
                new Error('Internal error'),
                'Falha inesperada.'
            )
        ).toBe('Falha inesperada.');
    });
});
