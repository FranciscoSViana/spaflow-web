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
    TimeBlockService
} from './time-block.service';

import {
    TimeBlock
} from '../models/time-block.model';

describe('TimeBlockService', () => {

    const endpoint =
        `${environment.apiUrl}/availability/blocks`;

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const id =
        '33333333-3333-4333-8333-333333333333';

    const professionalId =
        '44444444-4444-4444-8444-444444444444';

    const block: TimeBlock = {

        id,

        tenantId,

        professionalId: null,

        start: '2026-12-18T12:00:00Z',

        end: '2026-12-18T13:00:00Z',

        reason: 'Manutenção',

        cancelledAt: null,

        cancelledBy: null
    };

    const payload = {

        professionalId: null,

        start: block.start,

        end: block.end,

        reason: block.reason
    };

    let service: TimeBlockService;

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

        service = TestBed.inject(TimeBlockService);

        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {

        http.verify();

        vi.clearAllMocks();
    });

    it('should list establishment blocks', async () => {

        const result = firstValueFrom(
            service.list({
                professionalId: null,
                from: block.start,
                to: block.end
            })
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
            request.request.params.get('from')
        ).toBe(block.start);

        expect(
            request.request.params.get('to')
        ).toBe(block.end);

        expect(
            request.request.params.has('professionalId')
        ).toBe(false);

        request.flush([block]);

        expect(await result).toEqual([block]);
    });

    it('should list professional and general blocks', async () => {

        const result = firstValueFrom(
            service.list({
                professionalId,
                from: block.start,
                to: block.end
            })
        );

        const request = http.expectOne(
            req => req.url === endpoint
        );

        expect(
            request.request.params.get('professionalId')
        ).toBe(professionalId);

        const generalBlock = {
            ...block,
            professionalId: null
        };

        const individualBlock = {
            ...block,
            id: '99999999-9999-4999-8999-999999999999',
            professionalId
        };

        request.flush([
            generalBlock,
            individualBlock
        ]);

        await expect(result).resolves.toEqual([
            generalBlock,
            individualBlock
        ]);
    });

    it('should reject block from another professional in list', async () => {

        const result = firstValueFrom(
            service.list({
                professionalId,
                from: block.start,
                to: block.end
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(
            req => req.url === endpoint
        ).flush([
            {
                ...block,
                professionalId:
                    '99999999-9999-4999-8999-999999999999'
            }
        ]);

        await assertion;
    });

    it('should reject cancelled blocks in list', async () => {

        const result = firstValueFrom(
            service.list({
                professionalId: null,
                from: block.start,
                to: block.end
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(
            req => req.url === endpoint
        ).flush([
            {
                ...block,
                professionalId: null,
                cancelledAt: '2026-12-17T12:00:00Z',
                cancelledBy:
                    '99999999-9999-4999-8999-999999999999'
            }
        ]);

        await assertion;
    });

    it('should reject foreign tenant in professional block list', async () => {

        const result = firstValueFrom(
            service.list({
                professionalId,
                from: block.start,
                to: block.end
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(
            req => req.url === endpoint
        ).flush([
            {
                ...block,
                professionalId: null,
                tenantId:
                    '99999999-9999-4999-8999-999999999999'
            }
        ]);

        await assertion;
    });

    it('should get block by identifier', async () => {

        const result = firstValueFrom(
            service.get(id)
        );

        http.expectOne(`${endpoint}/${id}`)
            .flush(block);

        expect(await result).toEqual(block);
    });

    it('should create block with normalized reason', async () => {

        const result = firstValueFrom(
            service.create({
                ...payload,
                reason: '  Manutenção  '
            })
        );

        const request = http.expectOne(endpoint);

        expect(request.request.method).toBe('POST');

        expect(request.request.body).toEqual(payload);

        request.flush(block, {
            status: 201,
            statusText: 'Created'
        });

        expect(await result).toEqual(block);
    });

    it('should normalize empty reason to null', async () => {

        const result = firstValueFrom(
            service.create({
                ...payload,
                reason: '   '
            })
        );

        const request = http.expectOne(endpoint);

        expect(request.request.body.reason).toBeNull();

        request.flush(
            {
                ...block,
                reason: null
            },
            {
                status: 201,
                statusText: 'Created'
            }
        );

        expect((await result).reason).toBeNull();
    });

    it('should update only mutable fields', async () => {

        const result = firstValueFrom(
            service.update(id, {
                start: block.start,
                end: block.end,
                reason: block.reason
            })
        );

        const request =
            http.expectOne(`${endpoint}/${id}`);

        expect(request.request.method).toBe('PUT');

        expect(request.request.body).toEqual({
            start: block.start,
            end: block.end,
            reason: block.reason
        });

        request.flush(block);

        expect(await result).toEqual(block);
    });

    it('should cancel block with 204 response', async () => {

        const result = firstValueFrom(
            service.cancel(id)
        );

        const request =
            http.expectOne(`${endpoint}/${id}`);

        expect(request.request.method).toBe('DELETE');

        expect(request.request.body).toBeNull();

        request.flush(null, {
            status: 204,
            statusText: 'No Content'
        });

        expect(await result).toBeUndefined();
    });

    it('should reject inverted period without HTTP', async () => {

        await expect(
            firstValueFrom(
                service.create({
                    ...payload,
                    start: block.end,
                    end: block.start
                })
            )
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject invalid reason without HTTP', async () => {

        await expect(
            firstValueFrom(
                service.create({
                    ...payload,
                    reason: 'a'.repeat(256)
                })
            )
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject local datetime without UTC offset', async () => {

        await expect(
            firstValueFrom(
                service.create({
                    ...payload,
                    start: '2026-12-18T09:00:00'
                })
            )
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject foreign tenant block', async () => {

        const result = firstValueFrom(
            service.get(id)
        );

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(`${endpoint}/${id}`).flush({
            ...block,
            tenantId: professionalId
        });

        await assertion;
    });

    it('should reject response after logout', async () => {

        const result = firstValueFrom(
            service.get(id)
        );

        const assertion =
            expect(result).rejects.toThrow();

        const request =
            http.expectOne(`${endpoint}/${id}`);

        auth.isAuthenticated.mockReturnValue(false);

        request.flush(block);

        await assertion;
    });

    it('should reject stale generation response', async () => {

        const result = firstValueFrom(
            service.get(id)
        );

        const assertion =
            expect(result).rejects.toThrow();

        const request =
            http.expectOne(`${endpoint}/${id}`);

        auth.generation.mockReturnValue(2);

        request.flush(block);

        await assertion;
    });

    it('should propagate cancellation conflict', async () => {

        const result = firstValueFrom(
            service.cancel(id)
        );

        const assertion =
            expect(result).rejects.toMatchObject({
                status: 409
            });

        http.expectOne(`${endpoint}/${id}`).flush(
            {},
            {
                status: 409,
                statusText: 'Conflict'
            }
        );

        await assertion;
    });
});
