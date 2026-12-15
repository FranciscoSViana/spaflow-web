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
    WeeklyHoursService
} from './weekly-hours.service';

import {
    WeeklyHours
} from '../models/weekly-hours.model';

describe('WeeklyHoursService', () => {

    const endpoint =
        `${environment.apiUrl}/availability/weekly-hours`;

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const id =
        '33333333-3333-4333-8333-333333333333';

    const professionalId =
        '44444444-4444-4444-8444-444444444444';

    const hours: WeeklyHours = {

        id,

        tenantId,

        professionalId: null,

        dayOfWeek: 'MONDAY',

        start: '09:00:00',

        end: '18:00:00'
    };

    let service: WeeklyHoursService;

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

        service = TestBed.inject(WeeklyHoursService);

        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {

        http.verify();

        vi.clearAllMocks();
    });

    it('should list establishment hours', async () => {

        const result = firstValueFrom(
            service.list({
                professionalId: null
            })
        );

        const request = http.expectOne(endpoint);

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        expect(
            request.request.params.has('professionalId')
        ).toBe(false);

        request.flush([hours]);

        expect(await result).toEqual([hours]);
    });

    it('should list professional hours by day', async () => {

        const result = firstValueFrom(
            service.list({
                professionalId,
                dayOfWeek: 'MONDAY'
            })
        );

        const request = http.expectOne(
            req => req.url === endpoint
        );

        expect(
            request.request.params.get('professionalId')
        ).toBe(professionalId);

        expect(
            request.request.params.get('dayOfWeek')
        ).toBe('MONDAY');

        request.flush([
            {
                ...hours,
                professionalId
            }
        ]);

        expect(await result).toHaveLength(1);
    });

    it('should get hours by identifier', async () => {

        const result = firstValueFrom(
            service.get(id)
        );

        const request =
            http.expectOne(`${endpoint}/${id}`);

        expect(request.request.method).toBe('GET');

        request.flush(hours);

        expect(await result).toEqual(hours);
    });

    it('should create normalized hours', async () => {

        const result = firstValueFrom(
            service.create({
                professionalId: null,
                dayOfWeek: 'MONDAY',
                start: '09:00',
                end: '18:00'
            })
        );

        const request = http.expectOne(endpoint);

        expect(request.request.method).toBe('POST');

        expect(request.request.body).toEqual({
            professionalId: null,
            dayOfWeek: 'MONDAY',
            start: '09:00:00',
            end: '18:00:00'
        });

        request.flush(hours, {
            status: 201,
            statusText: 'Created'
        });

        expect(await result).toEqual(hours);
    });

    it('should update hours without professional identifier', async () => {

        const result = firstValueFrom(
            service.update(id, {
                dayOfWeek: 'MONDAY',
                start: '09:00',
                end: '18:00'
            })
        );

        const request =
            http.expectOne(`${endpoint}/${id}`);

        expect(request.request.method).toBe('PUT');

        expect(request.request.body).not.toHaveProperty(
            'professionalId'
        );

        expect(request.request.body).not.toHaveProperty(
            'tenantId'
        );

        request.flush(hours);

        expect(await result).toEqual(hours);
    });

    it('should delete hours with 204 response', async () => {

        const result = firstValueFrom(
            service.delete(id)
        );

        const request =
            http.expectOne(`${endpoint}/${id}`);

        expect(request.request.method).toBe('DELETE');

        request.flush(null, {
            status: 204,
            statusText: 'No Content'
        });

        expect(await result).toBeUndefined();
    });

    it('should reject invalid identifier without HTTP', async () => {

        await expect(
            firstValueFrom(service.get('invalid'))
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject invalid hours range without HTTP', async () => {

        await expect(
            firstValueFrom(
                service.create({
                    professionalId: null,
                    dayOfWeek: 'MONDAY',
                    start: '18:00',
                    end: '09:00'
                })
            )
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject foreign tenant response', async () => {

        const result = firstValueFrom(
            service.get(id)
        );

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(`${endpoint}/${id}`).flush({
            ...hours,
            tenantId: professionalId
        });

        await assertion;
    });

    it('should reject stale session response', async () => {

        const result = firstValueFrom(
            service.get(id)
        );

        const assertion =
            expect(result).rejects.toThrow();

        const request =
            http.expectOne(`${endpoint}/${id}`);

        auth.generation.mockReturnValue(2);

        request.flush(hours);

        await assertion;
    });

    it('should reject unauthenticated request', async () => {

        auth.isAuthenticated.mockReturnValue(false);

        await expect(
            firstValueFrom(service.get(id))
        ).rejects.toThrow();

        http.expectNone(() => true);
    });

    it('should reject unexpected create status', async () => {

        const result = firstValueFrom(
            service.create({
                professionalId: null,
                dayOfWeek: 'MONDAY',
                start: '09:00',
                end: '18:00'
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush(hours);

        await assertion;
    });

    it('should propagate booking protection conflict', async () => {

        const result = firstValueFrom(
            service.delete(id)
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
