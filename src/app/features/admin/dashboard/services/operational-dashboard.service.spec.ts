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
    AUTHENTICATION_CONTEXT
} from '../../../../core/auth/context/authentication-context';

import {
    OperationalDashboardService
} from './operational-dashboard.service';

import {
    OperationalDashboard
} from '../models/operational-dashboard.model';

import {
    OperationalDashboardQueryRequest
} from '../requests/operational-dashboard-query.request';

describe('OperationalDashboardService', () => {

    let service: OperationalDashboardService;

    let http: HttpTestingController;

    const endpoint =
        '/api/v1/dashboard/operational';

    const query: OperationalDashboardQueryRequest = {

        from: '2026-12-01',

        to: '2026-12-31'
    };

    const response: OperationalDashboard = {

        from: query.from,

        to: query.to,

        timezone: 'America/Sao_Paulo',

        generatedAt: '2026-12-14T12:00:00Z',

        professionalId: null,

        serviceId: null,

        bookings: {

            total: 10,

            pendingConfirmation: 1,

            confirmed: 3,

            completed: 3,

            cancelled: 1,

            noShow: 1,

            expired: 1,

            upcoming: 2,

            completionRate: 30,

            cancellationRate: 10,

            noShowRate: 10,

            expirationRate: 10
        }
    };

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(
            OperationalDashboardService
        );

        http = TestBed.inject(
            HttpTestingController
        );
    });

    afterEach(() => {

        http.verify();
    });

    function expectRequest() {

        return http.expectOne(request =>

            request.url === endpoint
        );
    }

    it('should create the service', () => {

        expect(service).toBeTruthy();
    });

    it('should use the TENANT authentication context', () => {

        service.summarize(query).subscribe();

        const request = expectRequest();

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush(response);
    });

    it('should send the requested period', () => {

        service.summarize(query).subscribe();

        const request = expectRequest();

        expect(
            request.request.params.get('from')
        ).toBe(query.from);

        expect(
            request.request.params.get('to')
        ).toBe(query.to);

        request.flush(response);
    });

    it('should not send a tenant identifier', () => {

        service.summarize(query).subscribe();

        const request = expectRequest();

        expect(
            request.request.params.has('tenantId')
        ).toBe(false);

        request.flush(response);
    });

    it('should support optional resource filters', () => {

        const professionalId =
            '11111111-1111-4111-8111-111111111111';

        const serviceId =
            '22222222-2222-4222-8222-222222222222';

        service.summarize({

            ...query,

            professionalId,

            serviceId

        }).subscribe();

        const request = expectRequest();

        expect(
            request.request.params.get('professionalId')
        ).toBe(professionalId);

        expect(
            request.request.params.get('serviceId')
        ).toBe(serviceId);

        request.flush({

            ...response,

            professionalId,

            serviceId
        });
    });

    it('should return immutable validated data', () => {

        const next = vi.fn();

        service.summarize(query).subscribe(next);

        expectRequest().flush(response);

        expect(next).toHaveBeenCalledWith(response);

        const result = next.mock.calls[0][0];

        expect(Object.isFrozen(result)).toBe(true);

        expect(
            Object.isFrozen(result.bookings)
        ).toBe(true);
    });

    it('should discard unexpected response properties', () => {

        const next = vi.fn();

        service.summarize(query).subscribe(next);

        expectRequest().flush({

            ...response,

            internalData: 'unexpected',

            bookings: {

                ...response.bookings,

                internalData: 'unexpected'
            }
        });

        const result = next.mock.calls[0][0];

        expect(result).not.toHaveProperty('internalData');

        expect(result.bookings)
            .not.toHaveProperty('internalData');
    });

    const invalidQueries: OperationalDashboardQueryRequest[] = [

        {
            from: 'invalid',
            to: query.to
        },

        {
            from: '2026-02-30',
            to: query.to
        },

        {
            from: query.to,
            to: query.from
        },

        {
            from: '2025-01-01',
            to: '2026-12-31'
        },

        {
            ...query,
            professionalId: 'invalid'
        },

        {
            ...query,
            serviceId: '00000000-0000-0000-0000-000000000000'
        }
    ];

    invalidQueries.forEach((invalid, index) => {

        it(`should reject invalid query ${index + 1}`, () => {

            const error = vi.fn();

            service.summarize(invalid).subscribe({

                error
            });

            expect(error).toHaveBeenCalledTimes(1);

            http.expectNone(request =>

                request.url === endpoint
            );
        });
    });

    const invalidResponses: unknown[] = [

        null,

        {},

        {
            ...response,
            from: '2026-11-01'
        },

        {
            ...response,
            timezone: 'Invalid/Timezone'
        },

        {
            ...response,
            generatedAt: 'invalid'
        },

        {
            ...response,
            professionalId: '11111111-1111-4111-8111-111111111111'
        },

        {
            ...response,
            bookings: {
                ...response.bookings,
                total: 100
            }
        },

        {
            ...response,
            bookings: {
                ...response.bookings,
                upcoming: 4
            }
        },

        {
            ...response,
            bookings: {
                ...response.bookings,
                cancelled: -1
            }
        },

        {
            ...response,
            bookings: {
                ...response.bookings,
                completionRate: 99
            }
        },

        {
            ...response,
            bookings: {
                ...response.bookings,
                confirmed: 1.5
            }
        }
    ];

    invalidResponses.forEach((invalid, index) => {

        it(`should reject invalid response ${index + 1}`, () => {

            const error = vi.fn();

            service.summarize(query).subscribe({

                error
            });

            expectRequest().flush(
                invalid as Record<string, unknown> | null
            );

            expect(error).toHaveBeenCalledTimes(1);
        });
    });

    it('should accept an empty booking summary', () => {

        const next = vi.fn();

        service.summarize(query).subscribe(next);

        expectRequest().flush({

            ...response,

            bookings: {

                total: 0,

                pendingConfirmation: 0,

                confirmed: 0,

                completed: 0,

                cancelled: 0,

                noShow: 0,

                expired: 0,

                upcoming: 0,

                completionRate: 0,

                cancellationRate: 0,

                noShowRate: 0,

                expirationRate: 0
            }
        });

        expect(next).toHaveBeenCalledTimes(1);
    });

    for (const status of [400, 401, 403, 429, 500]) {

        it(`should propagate HTTP ${status}`, () => {

            const error = vi.fn();

            service.summarize(query).subscribe({

                error
            });

            expectRequest().flush(

                {},

                {
                    status,

                    statusText: 'Request failed'
                }
            );

            expect(error).toHaveBeenCalledTimes(1);

            expect(
                error.mock.calls[0][0].status
            ).toBe(status);
        });
    }
});
