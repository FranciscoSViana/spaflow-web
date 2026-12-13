import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    describe,
    expect,
    it
} from 'vitest';

import {
    resolvePlatformHttpError
} from './platform-http-error';

describe('resolvePlatformHttpError', () => {

    it.each([
        [0, true],
        [400, false],
        [401, false],
        [403, false],
        [404, false],
        [409, false],
        [429, true],
        [500, true],
        [502, true],
        [503, true],
        [418, false]
    ] as const)(
        'should safely handle HTTP status %s',
        (status, retryable) => {

            const error = new HttpErrorResponse({
                status,
                error: {
                    message: 'Internal sensitive information'
                }
            });

            const result =
                resolvePlatformHttpError(error);

            expect(result.message.length)
                .toBeGreaterThan(0);

            expect(result.retryable)
                .toBe(retryable);

            expect(result.message)
                .not.toContain(
                    'Internal sensitive information'
                );
        }
    );

    it('should handle unexpected errors', () => {

        const result = resolvePlatformHttpError(
            new Error('Internal exception')
        );

        expect(result.retryable).toBe(false);

        expect(result.message)
            .not.toContain('Internal exception');
    });

    it('should handle null errors', () => {

        const result =
            resolvePlatformHttpError(null);

        expect(result.message).toBeTruthy();

        expect(result.retryable).toBe(false);
    });
});
