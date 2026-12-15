import {
    TestBed
} from '@angular/core/testing';

import {
    provideHttpClient
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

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
    AvailableSlotsService
} from './available-slots.service';

import {
    AvailableSlotsQueryRequest
} from '../requests/available-slots-query.request';

describe('AvailableSlotsService', () => {

    const endpoint =
        `${environment.apiUrl}/availability/slots`;

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const professionalId =
        '33333333-3333-4333-8333-333333333333';

    const query: AvailableSlotsQueryRequest = {

        professionalId,

        date: '2026-12-18',

        durationMinutes: 60
    };

    const slot = {

        start: '2026-12-18T09:00:00-03:00',

        end: '2026-12-18T10:00:00-03:00'
    };

    let service: AvailableSlotsService;

    let http: HttpTestingController;

    const auth = {

        user: vi.fn(),

        generation: vi.fn(),

        isAuthenticated: vi.fn()
    };

    beforeEach(() => {

        auth.user.mockReturnValue({
            tenantId,
            userId
        });

        auth.generation.mockReturnValue(1);

        auth.isAuthenticated.mockReturnValue(true);

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting(),

                {
                    provide: AuthService,
                    useValue: auth
                }
            ]
        });

        service = TestBed.inject(AvailableSlotsService);

        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {

        http.verify();

        vi.clearAllMocks();
    });

    it('should request slots with default parameters', async () => {

        const result = firstValueFrom(
            service.list(query)
        );

        const request = http.expectOne(
            req => req.url === endpoint
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        expect(
            request.request.params.get('professionalId')
        ).toBe(professionalId);

        expect(
            request.request.params.get('date')
        ).toBe('2026-12-18');

        expect(
            request.request.params.get('durationMinutes')
        ).toBe('60');

        expect(
            request.request.params.get('bufferBeforeMinutes')
        ).toBe('0');

        expect(
            request.request.params.get('bufferAfterMinutes')
        ).toBe('0');

        expect(
            request.request.params.get('stepMinutes')
        ).toBe('15');

        expect(
            request.request.params.has('tenantId')
        ).toBe(false);

        request.flush([slot]);

        expect(await result).toEqual([slot]);
    });

    it('should request custom buffers and step', async () => {

        const result = firstValueFrom(
            service.list({
                ...query,
                bufferBeforeMinutes: 10,
                bufferAfterMinutes: 15,
                stepMinutes: 30
            })
        );

        const request = http.expectOne(
            req => req.url === endpoint
        );

        expect(
            request.request.params.get('bufferBeforeMinutes')
        ).toBe('10');

        expect(
            request.request.params.get('bufferAfterMinutes')
        ).toBe('15');

        expect(
            request.request.params.get('stepMinutes')
        ).toBe('30');

        request.flush([slot]);

        expect(await result).toEqual([slot]);
    });

    it('should accept empty availability', async () => {

        const result = firstValueFrom(
            service.list(query)
        );

        http.expectOne(
            req => req.url === endpoint
        ).flush([]);

        expect(await result).toEqual([]);
    });

    it.each([
        { professionalId: 'invalid' },
        { date: '2026-02-30' },
        { durationMinutes: 4 },
        { durationMinutes: 481 },
        { durationMinutes: 60.5 },
        { bufferBeforeMinutes: -1 },
        { bufferBeforeMinutes: 241 },
        { bufferAfterMinutes: -1 },
        { bufferAfterMinutes: 241 },
        { stepMinutes: 4 },
        { stepMinutes: 121 }
    ])('should reject invalid query without HTTP', async (patch) => {

        await expect(
            firstValueFrom(
                service.list({
                    ...query,
                    ...patch
                })
            )
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject inconsistent slot duration', async () => {

        const result = firstValueFrom(
            service.list(query)
        );

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(
            req => req.url === endpoint
        ).flush([
            {
                ...slot,
                end: '2026-12-18T09:30:00-03:00'
            }
        ]);

        await assertion;
    });

    it('should reject malformed slot response', async () => {

        const result = firstValueFrom(
            service.list(query)
        );

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(
            req => req.url === endpoint
        ).flush({ content: [slot] });

        await assertion;
    });

    it('should reject stale session response', async () => {

        const result = firstValueFrom(
            service.list(query)
        );

        const assertion =
            expect(result).rejects.toThrow();

        const request = http.expectOne(
            req => req.url === endpoint
        );

        auth.generation.mockReturnValue(2);

        request.flush([slot]);

        await assertion;
    });

    it('should reject changed tenant response', async () => {

        const result = firstValueFrom(
            service.list(query)
        );

        const assertion =
            expect(result).rejects.toThrow();

        const request = http.expectOne(
            req => req.url === endpoint
        );

        auth.user.mockReturnValue({
            tenantId: professionalId,
            userId
        });

        request.flush([slot]);

        await assertion;
    });

    it('should reject unauthenticated query', async () => {

        auth.isAuthenticated.mockReturnValue(false);

        await expect(
            firstValueFrom(service.list(query))
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should propagate forbidden response', async () => {

        const result = firstValueFrom(
            service.list(query)
        );

        const assertion =
            expect(result).rejects.toMatchObject({
                status: 403
            });

        http.expectOne(
            req => req.url === endpoint
        ).flush(
            {},
            {
                status: 403,
                statusText: 'Forbidden'
            }
        );

        await assertion;
    });
});
