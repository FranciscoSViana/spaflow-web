import {
    provideHttpClient,
    HttpErrorResponse
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    TestBed
} from '@angular/core/testing';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    firstValueFrom
} from 'rxjs';

import {
    environment
} from '../../../../../environments/environment';

import {
    AuthService
} from '../../../../core/auth/services/auth';

import {
    AUTHENTICATION_CONTEXT
} from '../../../../core/auth/context/authentication-context';

import {
    AvailabilityContextService
} from './availability-context.service';

describe('AvailabilityContextService', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const anotherTenantId =
        '22222222-2222-4222-8222-222222222222';

    const userId =
        '33333333-3333-4333-8333-333333333333';

    const anotherUserId =
        '44444444-4444-4444-8444-444444444444';

    const endpoint =
        `${environment.apiUrl}/availability/context`;

    let service: AvailabilityContextService;

    let http: HttpTestingController;

    const user = vi.fn();

    const isAuthenticated = vi.fn();

    const generation = vi.fn();

    function validResponse(
        timezone: string = 'America/Sao_Paulo'
    ): Record<string, unknown> {

        return {
            tenantId,
            timezone
        };
    }

    beforeEach(() => {

        vi.resetAllMocks();

        user.mockReturnValue({
            tenantId,
            userId
        });

        isAuthenticated.mockReturnValue(true);

        generation.mockReturnValue(1);

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting(),

                AvailabilityContextService,

                {
                    provide: AuthService,

                    useValue: {
                        user,
                        isAuthenticated,
                        generation
                    }
                }
            ]
        });

        service = TestBed.inject(
            AvailabilityContextService
        );

        http = TestBed.inject(
            HttpTestingController
        );
    });

    afterEach(() => {

        http.verify();

        TestBed.resetTestingModule();
    });

    it('should create the service', () => {

        expect(service).toBeTruthy();
    });

    it('should request the temporal context using GET', async () => {

        const result = firstValueFrom(service.get());

        const request = http.expectOne(endpoint);

        expect(request.request.method).toBe('GET');

        expect(request.request.body).toBeNull();

        expect(request.request.params.keys()).toEqual([]);

        request.flush(validResponse());

        await expect(result).resolves.toEqual({

            tenantId,

            timezone: 'America/Sao_Paulo'
        });
    });

    it('should use explicit TENANT authentication context', async () => {

        const result = firstValueFrom(service.get());

        const request = http.expectOne(endpoint);

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush(validResponse());

        await result;

        expect(user).toHaveBeenCalledWith('TENANT');

        expect(isAuthenticated)
            .toHaveBeenCalledWith('TENANT');

        expect(generation)
            .toHaveBeenCalledWith('TENANT');
    });

    it('should not send tenant identifiers as parameters', async () => {

        const result = firstValueFrom(service.get());

        const request = http.expectOne(endpoint);

        expect(
            request.request.params.has('tenantId')
        ).toBe(false);

        expect(
            request.request.url.includes(tenantId)
        ).toBe(false);

        request.flush(validResponse());

        await result;
    });

    it('should return an immutable context', async () => {

        const result = firstValueFrom(service.get());

        http.expectOne(endpoint).flush(validResponse());

        expect(
            Object.isFrozen(await result)
        ).toBe(true);
    });

    it('should discard unexpected response properties', async () => {

        const result = firstValueFrom(service.get());

        http.expectOne(endpoint).flush({

            ...validResponse(),

            internalField: 'unexpected',

            permission: 'platform.owner'
        });

        await expect(result).resolves.toEqual({

            tenantId,

            timezone: 'America/Sao_Paulo'
        });
    });

    it.each([

        'America/Sao_Paulo',

        'America/Manaus',

        'America/Rio_Branco',

        'America/New_York',

        'Europe/Lisbon',

        'Asia/Kathmandu',

        'UTC'

    ])('should accept timezone %s', async timezone => {

        const result = firstValueFrom(service.get());

        http.expectOne(endpoint).flush(
            validResponse(timezone)
        );

        await expect(result).resolves.toEqual({

            tenantId,

            timezone
        });
    });

    it.each([

        null,

        [],

        'invalid',

        123,

        {},

        { tenantId },

        { timezone: 'UTC' }

    ])('should reject malformed response %j', async body => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toBeInstanceOf(Error);

        http.expectOne(endpoint).flush(body);

        await assertion;
    });

    it.each([

        null,

        undefined,

        '',

        ' ',

        'Invalid/Timezone',

        'America/Unknown',

        ' America/Sao_Paulo',

        'America/Sao_Paulo ',

        123,

        true,

        'a'.repeat(61)

    ])('should reject invalid timezone %j', async timezone => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush({

            tenantId,

            timezone
        });

        await assertion;
    });

    it('should reject a response from another tenant', async () => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush({

            tenantId: anotherTenantId,

            timezone: 'America/Manaus'
        });

        await assertion;
    });

    it('should reject an invalid tenant identifier', async () => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush({

            tenantId: 'invalid-tenant',

            timezone: 'UTC'
        });

        await assertion;
    });

    it('should reject a zero UUID', async () => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush({

            tenantId:
                '00000000-0000-0000-0000-000000000000',

            timezone: 'UTC'
        });

        await assertion;
    });

    it('should reject unauthenticated requests without HTTP calls', async () => {

        isAuthenticated.mockReturnValue(false);

        await expect(
            firstValueFrom(service.get())
        ).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('should reject missing administrative user', async () => {

        user.mockReturnValue(null);

        await expect(
            firstValueFrom(service.get())
        ).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('should reject missing tenant in the session', async () => {

        user.mockReturnValue({

            tenantId: null,

            userId
        });

        await expect(
            firstValueFrom(service.get())
        ).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('should reject invalid user identifier', async () => {

        user.mockReturnValue({

            tenantId,

            userId: 'invalid'
        });

        await expect(
            firstValueFrom(service.get())
        ).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('should reject changed session generation', async () => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toThrow();

        const request = http.expectOne(endpoint);

        generation.mockReturnValue(2);

        request.flush(validResponse());

        await assertion;
    });

    it('should reject changed tenant during request', async () => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toThrow();

        const request = http.expectOne(endpoint);

        user.mockReturnValue({

            tenantId: anotherTenantId,

            userId
        });

        request.flush(validResponse());

        await assertion;
    });

    it('should reject changed user during request', async () => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toThrow();

        const request = http.expectOne(endpoint);

        user.mockReturnValue({

            tenantId,

            userId: anotherUserId
        });

        request.flush(validResponse());

        await assertion;
    });

    it('should reject response after logout', async () => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toThrow();

        const request = http.expectOne(endpoint);

        isAuthenticated.mockReturnValue(false);

        request.flush(validResponse());

        await assertion;
    });

    it('should discard HTTP error from previous session', async () => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toThrow(
                'O contexto da sessão administrativa foi alterado.'
            );

        const request = http.expectOne(endpoint);

        generation.mockReturnValue(2);

        request.flush(

            { message: 'Previous session error' },

            {
                status: 403,

                statusText: 'Forbidden'
            }
        );

        await assertion;
    });

    it.each([

        400,

        401,

        403,

        404,

        429,

        500,

        503

    ])('should propagate HTTP status %i for current session', async status => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toMatchObject({

                status
            });

        http.expectOne(endpoint).flush(

            { message: 'Request failed' },

            {
                status,

                statusText: 'Request failed'
            }
        );

        await assertion;
    });

    it('should propagate network errors', async () => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toBeInstanceOf(
                HttpErrorResponse
            );

        http.expectOne(endpoint).error(
            new ProgressEvent('network error')
        );

        await assertion;
    });

    it('should reject unexpected successful HTTP status', async () => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush(

            validResponse(),

            {
                status: 201,

                statusText: 'Created'
            }
        );

        await assertion;
    });

    it('should reject empty HTTP response', async () => {

        const result = firstValueFrom(service.get());

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush(

            null,

            {
                status: 204,

                statusText: 'No Content'
            }
        );

        await assertion;
    });

    it('should not perform HTTP requests before subscription', () => {

        service.get();

        http.expectNone(endpoint);
    });

    it('should not cache context across requests', async () => {

        const first = firstValueFrom(service.get());

        http.expectOne(endpoint).flush(
            validResponse('America/Sao_Paulo')
        );

        await expect(first).resolves.toEqual({

            tenantId,

            timezone: 'America/Sao_Paulo'
        });

        const second = firstValueFrom(service.get());

        http.expectOne(endpoint).flush(
            validResponse('America/Manaus')
        );

        await expect(second).resolves.toEqual({

            tenantId,

            timezone: 'America/Manaus'
        });
    });

    it('should capture the session at subscription time', async () => {

        const observable = service.get();

        user.mockReturnValue({

            tenantId: anotherTenantId,

            userId
        });

        generation.mockReturnValue(2);

        const result = firstValueFrom(observable);

        http.expectOne(endpoint).flush({

            tenantId: anotherTenantId,

            timezone: 'America/Manaus'
        });

        await expect(result).resolves.toEqual({

            tenantId: anotherTenantId,

            timezone: 'America/Manaus'
        });
    });
});
