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
    SpaServiceService
} from './spa-service.service';

import {
    SpaService
} from '../models/spa-service.model';

import {
    SpaServiceRequest
} from '../requests/spa-service.request';

import {
    SpaServiceQueryRequest
} from '../requests/spa-service-query.request';

describe('SpaServiceService', () => {

    let service: SpaServiceService;

    let http: HttpTestingController;

    const endpoint = '/api/v1/services';

    const id =
        '11111111-1111-4111-8111-111111111111';

    const categoryId =
        '22222222-2222-4222-8222-222222222222';

    const anotherId =
        '33333333-3333-4333-8333-333333333333';

    const payload: SpaServiceRequest = {

        categoryId,

        name: 'Massagem Relaxante',

        description: 'Atendimento terapêutico',

        durationMinutes: 60,

        bufferBeforeMinutes: 5,

        bufferAfterMinutes: 10,

        price: 180
    };

    const response: SpaService = {

        ...payload,

        id,

        status: 'ACTIVE',

        publicVisible: true,

        createdAt: '2026-12-15T12:00:00Z',

        updatedAt: '2026-12-15T12:00:00Z'
    };

    const query: SpaServiceQueryRequest = {

        page: 0,

        size: 20
    };

    const page = {

        content: [response],

        number: 0,

        size: 20,

        totalElements: 1,

        totalPages: 1,

        numberOfElements: 1,

        first: true,

        last: true,

        empty: false
    };

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(
            SpaServiceService
        );

        http = TestBed.inject(
            HttpTestingController
        );
    });

    afterEach(() => {

        http.verify();
    });

    function expectListRequest() {

        return http.expectOne(

            request => request.url === endpoint
        );
    }

    it('should create the service', () => {

        expect(service).toBeTruthy();
    });

    it('should list services using TENANT context', () => {

        const next = vi.fn();

        service.list(query).subscribe(next);

        const request = expectListRequest();

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        expect(
            request.request.params.get('page')
        ).toBe('0');

        expect(
            request.request.params.get('size')
        ).toBe('20');

        expect(
            request.request.params.has('tenantId')
        ).toBe(false);

        request.flush(page);

        expect(next).toHaveBeenCalledWith(page);
    });

    it('should send optional filters', () => {

        service.list({

            ...query,

            search: ' Massagem ',

            categoryId,

            status: 'ACTIVE'

        }).subscribe();

        const request = expectListRequest();

        expect(
            request.request.params.get('search')
        ).toBe('Massagem');

        expect(
            request.request.params.get('categoryId')
        ).toBe(categoryId);

        expect(
            request.request.params.get('status')
        ).toBe('ACTIVE');

        request.flush(page);
    });

    it('should accept nested page metadata', () => {

        const next = vi.fn();

        service.list(query).subscribe(next);

        expectListRequest().flush({

            content: [response],

            page: {

                number: 0,

                size: 20,

                totalElements: 1,

                totalPages: 1
            }
        });

        expect(next).toHaveBeenCalledWith(page);
    });

    it('should accept an empty page', () => {

        const next = vi.fn();

        service.list(query).subscribe(next);

        expectListRequest().flush({

            content: [],

            number: 0,

            size: 20,

            totalElements: 0,

            totalPages: 0
        });

        expect(next).toHaveBeenCalledWith({

            content: [],

            number: 0,

            size: 20,

            totalElements: 0,

            totalPages: 0,

            numberOfElements: 0,

            first: true,

            last: true,

            empty: true
        });
    });

    it('should return immutable page data', () => {

        const next = vi.fn();

        service.list(query).subscribe(next);

        expectListRequest().flush(page);

        const result = next.mock.calls[0][0];

        expect(Object.isFrozen(result)).toBe(true);

        expect(
            Object.isFrozen(result.content)
        ).toBe(true);

        expect(
            Object.isFrozen(result.content[0])
        ).toBe(true);
    });

    it('should get a service by identifier', () => {

        const next = vi.fn();

        service.get(id).subscribe(next);

        const request = http.expectOne(
            `${endpoint}/${id}`
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush(response);

        expect(next).toHaveBeenCalledWith(response);
    });

    it('should reject an unexpected identifier', () => {

        const error = vi.fn();

        service.get(id).subscribe({

            error
        });

        http.expectOne(
            `${endpoint}/${id}`
        ).flush({

            ...response,

            id: anotherId
        });

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('should create a service', () => {

        const next = vi.fn();

        service.create(payload).subscribe(next);

        const request = http.expectOne(endpoint);

        expect(request.request.method).toBe('POST');

        expect(request.request.body).toEqual(payload);

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush(

            response,

            {

                status: 201,

                statusText: 'Created'
            }
        );

        expect(next).toHaveBeenCalledWith(response);
    });

    it('should discard unexpected request fields', () => {

        const input = {

            ...payload,

            tenantId: anotherId,

            status: 'INACTIVE',

            publicVisible: false
        };

        service.create(input).subscribe();

        const request = http.expectOne(endpoint);

        expect(request.request.body).toEqual(payload);

        request.flush(

            response,

            {

                status: 201,

                statusText: 'Created'
            }
        );
    });

    it('should update a service', () => {

        const next = vi.fn();

        service.update(id, payload).subscribe(next);

        const request = http.expectOne(
            `${endpoint}/${id}`
        );

        expect(request.request.method).toBe('PUT');

        expect(request.request.body).toEqual(payload);

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush(response);

        expect(next).toHaveBeenCalledWith(response);
    });

    it('should change service status', () => {

        const next = vi.fn();

        service.changeStatus(id, {

            status: 'INACTIVE'

        }).subscribe(next);

        const request = http.expectOne(
            `${endpoint}/${id}/status`
        );

        expect(request.request.method).toBe('PATCH');

        expect(request.request.body).toEqual({

            status: 'INACTIVE'
        });

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush({

            ...response,

            status: 'INACTIVE'
        });

        expect(next).toHaveBeenCalledWith({

            ...response,

            status: 'INACTIVE'
        });
    });

    it('should change public visibility', () => {

        const next = vi.fn();

        service.changeVisibility(id, {

            publicVisible: false

        }).subscribe(next);

        const request = http.expectOne(
            `${endpoint}/${id}/visibility`
        );

        expect(request.request.method).toBe('PATCH');

        expect(request.request.body).toEqual({

            publicVisible: false
        });

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush({

            ...response,

            publicVisible: false
        });

        expect(next).toHaveBeenCalledWith({

            ...response,

            publicVisible: false
        });
    });

    it('should reject unexpected status after mutation', () => {

        const error = vi.fn();

        service.changeStatus(id, {

            status: 'INACTIVE'

        }).subscribe({

            error
        });

        http.expectOne(
            `${endpoint}/${id}/status`
        ).flush(response);

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('should reject unexpected visibility after mutation', () => {

        const error = vi.fn();

        service.changeVisibility(id, {

            publicVisible: false

        }).subscribe({

            error
        });

        http.expectOne(
            `${endpoint}/${id}/visibility`
        ).flush(response);

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('should reject a different category after creation', () => {

        const error = vi.fn();

        service.create(payload).subscribe({

            error
        });

        http.expectOne(endpoint).flush(

            {

                ...response,

                categoryId: anotherId
            },

            {

                status: 201,

                statusText: 'Created'
            }
        );

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('should reject a different category in filtered results', () => {

        const error = vi.fn();

        service.list({

            ...query,

            categoryId: anotherId

        }).subscribe({

            error
        });

        expectListRequest().flush(page);

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('should reject a different status in filtered results', () => {

        const error = vi.fn();

        service.list({

            ...query,

            status: 'INACTIVE'

        }).subscribe({

            error
        });

        expectListRequest().flush(page);

        expect(error).toHaveBeenCalledTimes(1);
    });

    const invalidQueries: SpaServiceQueryRequest[] = [

        {
            page: -1,
            size: 20
        },

        {
            page: 0,
            size: 0
        },

        {
            page: 0,
            size: 101
        },

        {
            page: 0.5,
            size: 20
        },

        {
            ...query,
            categoryId: 'invalid'
        }
    ];

    invalidQueries.forEach((input, index) => {

        it(`should reject invalid query ${index + 1}`, () => {

            const error = vi.fn();

            service.list(input).subscribe({

                error
            });

            expect(error).toHaveBeenCalledTimes(1);

            http.expectNone(
                request => request.url === endpoint
            );
        });
    });

    const invalidPayloads: SpaServiceRequest[] = [

        {
            ...payload,
            categoryId: 'invalid'
        },

        {
            ...payload,
            name: '   '
        },

        {
            ...payload,
            name: 'a'.repeat(151)
        },

        {
            ...payload,
            durationMinutes: 0
        },

        {
            ...payload,
            durationMinutes: 1.5
        },

        {
            ...payload,
            bufferBeforeMinutes: -1
        },

        {
            ...payload,
            bufferAfterMinutes: -1
        },

        {
            ...payload,
            price: -1
        },

        {
            ...payload,
            price: 180.123
        },

        {
            ...payload,
            price: Number.NaN
        },

        {
            ...payload,
            price: 10_000_000_000
        }
    ];

    invalidPayloads.forEach((input, index) => {

        it(`should reject invalid payload ${index + 1}`, () => {

            const error = vi.fn();

            service.create(input).subscribe({

                error
            });

            expect(error).toHaveBeenCalledTimes(1);

            http.expectNone(endpoint);
        });
    });

    const invalidPages = [

        null,

        {},

        {
            ...page,
            number: 1
        },

        {
            ...page,
            size: 10
        },

        {
            ...page,
            totalElements: -1
        },

        {
            ...page,
            totalPages: 10
        },

        {
            ...page,
            content: [{
                ...response,
                price: -180
            }]
        },

        {
            ...page,
            content: [{
                ...response,
                status: 'UNKNOWN'
            }]
        },

        {
            ...page,
            content: [{
                ...response,
                publicVisible: 'true'
            }]
        },

        {
            ...page,
            content: [response, response],
            totalElements: 2
        }
    ];

    invalidPages.forEach((body, index) => {

        it(`should reject invalid page ${index + 1}`, () => {

            const error = vi.fn();

            service.list(query).subscribe({

                error
            });

            expectListRequest().flush(body);

            expect(error).toHaveBeenCalledTimes(1);
        });
    });

    it('should reject an invalid resource identifier', () => {

        const error = vi.fn();

        service.get('invalid').subscribe({

            error
        });

        expect(error).toHaveBeenCalledTimes(1);

        http.expectNone(

            request =>
                request.url.startsWith(endpoint)
        );
    });

    for (const status of [
        400, 401, 403, 404, 409, 429, 500
    ]) {

        it(`should propagate HTTP ${status}`, () => {

            const error = vi.fn();

            service.get(id).subscribe({

                error
            });

            http.expectOne(
                `${endpoint}/${id}`
            ).flush(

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
