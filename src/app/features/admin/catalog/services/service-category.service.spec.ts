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
    ServiceCategoryService
} from './service-category.service';

import {
    ServiceCategory
} from '../models/service-category.model';

import {
    ServiceCategoryRequest
} from '../requests/service-category.request';

describe('ServiceCategoryService', () => {

    let service: ServiceCategoryService;

    let http: HttpTestingController;

    const endpoint =
        '/api/v1/service-categories';

    const category: ServiceCategory = {

        id: '11111111-1111-4111-8111-111111111111',

        name: 'Massagens',

        description: 'Massagens terapêuticas',

        active: true,

        createdAt: '2026-12-15T12:00:00Z',

        updatedAt: '2026-12-15T12:00:00Z'
    };

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(
            ServiceCategoryService
        );

        http = TestBed.inject(
            HttpTestingController
        );
    });

    afterEach(() => {

        http.verify();
    });

    it('should create the service', () => {

        expect(service).toBeTruthy();
    });

    it('should list categories using TENANT context', () => {

        const next = vi.fn();

        service.list().subscribe(next);

        const request = http.expectOne(endpoint);

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        expect(
            request.request.params.has('tenantId')
        ).toBe(false);

        request.flush([category]);

        expect(next).toHaveBeenCalledWith(
            [category]
        );
    });

    it('should accept an empty category list', () => {

        const next = vi.fn();

        service.list().subscribe(next);

        http.expectOne(endpoint).flush([]);

        expect(next).toHaveBeenCalledWith([]);
    });

    it('should return immutable category data', () => {

        const next = vi.fn();

        service.list().subscribe(next);

        http.expectOne(endpoint).flush([category]);

        const result = next.mock.calls[0][0];

        expect(Object.isFrozen(result)).toBe(true);

        expect(Object.isFrozen(result[0])).toBe(true);
    });

    it('should discard unexpected properties', () => {

        const next = vi.fn();

        service.list().subscribe(next);

        http.expectOne(endpoint).flush([{

            ...category,

            tenantId: 'unexpected'
        }]);

        expect(
            next.mock.calls[0][0][0]
        ).not.toHaveProperty('tenantId');
    });

    it('should create a category', () => {

        const next = vi.fn();

        service.create({

            name: ' Massagens ',

            description: ' Massagens terapêuticas '

        }).subscribe(next);

        const request = http.expectOne(endpoint);

        expect(request.request.method).toBe('POST');

        expect(request.request.body).toEqual({

            name: 'Massagens',

            description: 'Massagens terapêuticas'
        });

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush(

            category,

            {

                status: 201,

                statusText: 'Created'
            }
        );

        expect(next).toHaveBeenCalledWith(category);
    });

    it('should normalize empty descriptions', () => {

        service.create({

            name: 'Massagens',

            description: '   '

        }).subscribe();

        const request = http.expectOne(endpoint);

        expect(
            request.request.body.description
        ).toBeNull();

        request.flush(

            {

                ...category,

                description: null
            },

            {

                status: 201,

                statusText: 'Created'
            }
        );
    });

    it('should discard unexpected request properties', () => {

        const payload = {

            name: 'Massagens',

            description: null,

            tenantId: 'another-tenant',

            active: false
        };

        service.create(payload).subscribe();

        const request = http.expectOne(endpoint);

        expect(request.request.body).toEqual({

            name: 'Massagens',

            description: null
        });

        request.flush(

            category,

            {

                status: 201,

                statusText: 'Created'
            }
        );
    });

    const invalidRequests: ServiceCategoryRequest[] = [

        {
            name: '',
            description: null
        },

        {
            name: '   ',
            description: null
        },

        {
            name: 'a'.repeat(101),
            description: null
        },

        {
            name: 'Massagens',
            description: 'a'.repeat(501)
        }
    ];

    invalidRequests.forEach((payload, index) => {

        it(`should reject invalid request ${index + 1}`, () => {

            const error = vi.fn();

            service.create(payload).subscribe({

                error
            });

            expect(error).toHaveBeenCalledTimes(1);

            http.expectNone(endpoint);
        });
    });

    const invalidResponses = [

        null,

        {},

        [{
            ...category,
            id: 'invalid'
        }],

        [{
            ...category,
            active: 'true'
        }],

        [{
            ...category,
            createdAt: 'invalid'
        }],

        [category, category]
    ];

    invalidResponses.forEach((body, index) => {

        it(`should reject invalid response ${index + 1}`, () => {

            const error = vi.fn();

            service.list().subscribe({

                error
            });

            http.expectOne(endpoint).flush(body);

            expect(error).toHaveBeenCalledTimes(1);
        });
    });

    it('should reject unexpected creation status', () => {

        const error = vi.fn();

        service.create({

            name: 'Massagens',

            description: null

        }).subscribe({

            error
        });

        http.expectOne(endpoint).flush(category);

        expect(error).toHaveBeenCalledTimes(1);
    });

    for (const status of [
        400, 401, 403, 409, 429, 500
    ]) {

        it(`should propagate HTTP ${status}`, () => {

            const error = vi.fn();

            service.create({

                name: 'Massagens',

                description: null

            }).subscribe({

                error
            });

            http.expectOne(endpoint).flush(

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
