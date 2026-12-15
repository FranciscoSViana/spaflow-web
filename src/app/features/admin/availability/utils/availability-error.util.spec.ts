import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    describe,
    expect,
    it
} from 'vitest';

import {
    resolveAvailabilityError
} from './availability-error.util';

describe('AvailabilityErrorUtil', () => {

    function httpError(
        status: number,
        error: unknown = null
    ): HttpErrorResponse {

        return new HttpErrorResponse({
            status,
            error
        });
    }

    it('should resolve network errors', () => {

        expect(
            resolveAvailabilityError(httpError(0))
        ).toContain('conectar');
    });

    it('should resolve unauthorized errors', () => {

        expect(
            resolveAvailabilityError(httpError(401))
        ).toContain('sessão expirou');
    });

    it('should resolve forbidden errors', () => {

        expect(
            resolveAvailabilityError(httpError(403))
        ).toContain('permissão');
    });

    it('should resolve validation errors', () => {

        expect(
            resolveAvailabilityError(httpError(400))
        ).toContain('Verifique');
    });

    it('should resolve unprocessable entities', () => {

        expect(
            resolveAvailabilityError(httpError(422))
        ).toContain('Verifique');
    });

    it('should resolve weekly hours not found', () => {

        expect(
            resolveAvailabilityError(
                httpError(404, {
                    code: 'WEEKLY_HOURS_NOT_FOUND'
                })
            )
        ).toContain('horário semanal');
    });

    it('should resolve weekly hours overlap', () => {

        expect(
            resolveAvailabilityError(
                httpError(409, {
                    code: 'WEEKLY_HOURS_OVERLAP'
                })
            )
        ).toContain('sobreposto');
    });

    it('should resolve cancelled block conflict', () => {

        expect(
            resolveAvailabilityError(
                httpError(409, {
                    code: 'TIME_BLOCK_ALREADY_CANCELLED'
                })
            )
        ).toContain('já foi cancelado');
    });

    it('should resolve started block conflict', () => {

        expect(
            resolveAvailabilityError(
                httpError(409, {
                    code: 'TIME_BLOCK_ALREADY_STARTED'
                })
            )
        ).toContain('iniciado');
    });

    it('should resolve ended block conflict', () => {

        expect(
            resolveAvailabilityError(
                httpError(409, {
                    code: 'TIME_BLOCK_ALREADY_ENDED'
                })
            )
        ).toContain('encerrado');
    });

    it('should resolve generic conflict', () => {

        expect(
            resolveAvailabilityError(httpError(409))
        ).toContain('agendamentos existentes');
    });

    it('should resolve rate limit', () => {

        expect(
            resolveAvailabilityError(httpError(429))
        ).toContain('Muitas solicitações');
    });

    it.each([
        500,
        502,
        503,
        504
    ])('should resolve server error %s', (status) => {

        expect(
            resolveAvailabilityError(httpError(status))
        ).toContain('temporariamente indisponível');
    });

    it('should not expose backend details', () => {

        const message: string =
            resolveAvailabilityError(
                httpError(500, {
                    detail: 'synthetic-internal-sql-error',
                    stackTrace: 'synthetic-stack-trace'
                })
            );

        expect(message).not.toContain(
            'synthetic-internal-sql-error'
        );

        expect(message).not.toContain(
            'synthetic-stack-trace'
        );
    });

    it('should not resolve inherited object properties', () => {

        expect(
            resolveAvailabilityError(
                httpError(409, {
                    code: 'constructor'
                })
            )
        ).toContain('conflita');
    });

    it('should prioritize authorization status', () => {

        expect(
            resolveAvailabilityError(
                httpError(403, {
                    code: 'TIME_BLOCK_ALREADY_STARTED'
                })
            )
        ).toContain('permissão');
    });

    it('should use fallback for unknown errors', () => {

        expect(
            resolveAvailabilityError(
                new Error('synthetic-error'),
                'Operação não concluída.'
            )
        ).toBe('Operação não concluída.');
    });
});
