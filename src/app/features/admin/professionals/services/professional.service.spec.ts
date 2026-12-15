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
    environment
} from '../../../../../environments/environment';

import {
    ProfessionalService
} from './professional.service';

import {
    Professional
} from '../models/professional.model';

import {
    ProfessionalRequest
} from '../requests/professional.request';

describe('ProfessionalService', () => {

    let service: ProfessionalService;

    let http: HttpTestingController;

    const base = `${environment.apiUrl}/professionals`;

    const id =
        '11111111-1111-4111-8111-111111111111';

    const serviceId =
        '22222222-2222-4222-8222-222222222222';

    const otherId =
        '33333333-3333-4333-8333-333333333333';

    const professional: Professional = {

        id,

        fullName: 'Ana Oliveira',

        email: null,

        phone: null,

        biography: null,

        status: 'ACTIVE',

        publicVisible: true,

        createdAt: '2026-12-15T10:00:00Z',

        updatedAt: '2026-12-15T10:00:00Z'
    };

    const payload: ProfessionalRequest = {

        fullName: professional.fullName,

        email: null,

        phone: null,

        biography: null
    };

    const association = {

        professionalId: id,

        serviceId,

        customPrice: null,

        customDurationMinutes: null
    };

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(
            ProfessionalService
        );

        http = TestBed.inject(
            HttpTestingController
        );
    });

    afterEach(() => {

        http.verify();
    });

    it('lists professionals with pagination', () => {

        const next = vi.fn();

        service.list({
            page: 0,
            size: 20
        }).subscribe(next);

        const request = http.expectOne(
            `${base}?page=0&size=20`
        );

        expect(request.request.method)
            .toBe('GET');

        request.flush({

            content: [professional],

            page: {

                number: 0,

                size: 20,

                totalElements: 1,

                totalPages: 1
            }
        });

        expect(next.mock.calls[0][0].content)
            .toEqual([professional]);
    });

    it.each([

        { page: -1, size: 20 },

        { page: 0, size: 0 },

        { page: 0, size: 101 },

        { page: 1.5, size: 20 }

    ])('rejects invalid pagination %o', query => {

        const error = vi.fn();

        service.list(query).subscribe({ error });

        http.expectNone(
            request => request.url === base
        );

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('gets a professional', () => {

        const next = vi.fn();

        service.get(id).subscribe(next);

        const request = http.expectOne(
            `${base}/${id}`
        );

        expect(request.request.method)
            .toBe('GET');

        request.flush(professional);

        expect(next)
            .toHaveBeenCalledWith(professional);
    });

    it('rejects another professional in response', () => {

        const error = vi.fn();

        service.get(id).subscribe({ error });

        http.expectOne(`${base}/${id}`).flush({

            ...professional,

            id: otherId
        });

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('creates a professional', () => {

        const next = vi.fn();

        service.create(payload).subscribe(next);

        const request = http.expectOne(base);

        expect(request.request.method)
            .toBe('POST');

        expect(request.request.body)
            .toEqual(payload);

        request.flush(professional, {

            status: 201,

            statusText: 'Created'
        });

        expect(next)
            .toHaveBeenCalledWith(professional);
    });

    it('normalizes optional fields and name', () => {

        service.create({

            fullName: '  Ana Oliveira  ',

            email: '   ',

            phone: '',

            biography: '  '

        }).subscribe();

        const request = http.expectOne(base);

        expect(request.request.body)
            .toEqual(payload);

        request.flush(professional, {

            status: 201,

            statusText: 'Created'
        });
    });

    it('rejects blank name without HTTP', () => {

        const error = vi.fn();

        service.create({

            ...payload,

            fullName: '   '

        }).subscribe({ error });

        http.expectNone(base);

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('updates a professional', () => {

        const next = vi.fn();

        service.update(id, payload).subscribe(next);

        const request = http.expectOne(
            `${base}/${id}`
        );

        expect(request.request.method)
            .toBe('PUT');

        expect(request.request.body)
            .toEqual(payload);

        request.flush(professional);

        expect(next)
            .toHaveBeenCalledWith(professional);
    });

    it('changes operational status', () => {

        const next = vi.fn();

        service.changeStatus(id, {

            status: 'INACTIVE'

        }).subscribe(next);

        const request = http.expectOne(
            `${base}/${id}/status`
        );

        expect(request.request.method)
            .toBe('PATCH');

        expect(request.request.body)
            .toEqual({ status: 'INACTIVE' });

        request.flush({

            ...professional,

            status: 'INACTIVE'
        });

        expect(next.mock.calls[0][0].status)
            .toBe('INACTIVE');
    });

    it('rejects incompatible status response', () => {

        const error = vi.fn();

        service.changeStatus(id, {

            status: 'INACTIVE'

        }).subscribe({ error });

        http.expectOne(
            `${base}/${id}/status`
        ).flush(professional);

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('changes public visibility', () => {

        const next = vi.fn();

        service.changeVisibility(id, {

            publicVisible: false

        }).subscribe(next);

        const request = http.expectOne(
            `${base}/${id}/visibility`
        );

        expect(request.request.method)
            .toBe('PATCH');

        expect(request.request.body)
            .toEqual({ publicVisible: false });

        request.flush({

            ...professional,

            publicVisible: false
        });

        expect(next.mock.calls[0][0].publicVisible)
            .toBe(false);
    });

    it('rejects incompatible visibility response', () => {

        const error = vi.fn();

        service.changeVisibility(id, {

            publicVisible: false

        }).subscribe({ error });

        http.expectOne(
            `${base}/${id}/visibility`
        ).flush(professional);

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('lists associated services', () => {

        const next = vi.fn();

        service.listServices(id).subscribe(next);

        const request = http.expectOne(
            `${base}/${id}/services`
        );

        expect(request.request.method)
            .toBe('GET');

        request.flush([association]);

        expect(next)
            .toHaveBeenCalledWith([association]);
    });

    it('rejects associations of another professional', () => {

        const error = vi.fn();

        service.listServices(id).subscribe({ error });

        http.expectOne(
            `${base}/${id}/services`
        ).flush([{

            ...association,

            professionalId: otherId
        }]);

        expect(error).toHaveBeenCalledTimes(1);
    });

    it('assigns service using default price and duration', () => {

        const next = vi.fn();

        const body = {

            serviceId,

            customPrice: null,

            customDurationMinutes: null
        };

        service.assignService(
            id,
            body
        ).subscribe(next);

        const request = http.expectOne(
            `${base}/${id}/services`
        );

        expect(request.request.method)
            .toBe('POST');

        expect(request.request.body)
            .toEqual(body);

        request.flush(association, {

            status: 201,

            statusText: 'Created'
        });

        expect(next)
            .toHaveBeenCalledWith(association);
    });

    it('preserves explicit zero custom price', () => {

        const next = vi.fn();

        service.assignService(id, {

            serviceId,

            customPrice: 0,

            customDurationMinutes: 90

        }).subscribe(next);

        const request = http.expectOne(
            `${base}/${id}/services`
        );

        expect(request.request.body.customPrice)
            .toBe(0);

        request.flush({

            ...association,

            customPrice: 0,

            customDurationMinutes: 90

        }, {

            status: 201,

            statusText: 'Created'
        });

        expect(next.mock.calls[0][0].customPrice)
            .toBe(0);
    });

    it('removes service association', () => {

        const next = vi.fn();

        service.removeService(
            id,
            serviceId
        ).subscribe(next);

        const request = http.expectOne(
            `${base}/${id}/services/${serviceId}`
        );

        expect(request.request.method)
            .toBe('DELETE');

        request.flush(null, {

            status: 204,

            statusText: 'No Content'
        });

        expect(next)
            .toHaveBeenCalledTimes(1);
    });

    it.each([

        '',

        'invalid',

        '00000000-0000-0000-0000-000000000000'

    ])('rejects invalid identifier %s', invalidId => {

        const error = vi.fn();

        service.get(invalidId).subscribe({ error });

        http.expectNone(
            request => request.url.startsWith(base)
        );

        expect(error).toHaveBeenCalledTimes(1);
    });

    it.each([
        400,
        401,
        403,
        404,
        409,
        500
    ])('propagates HTTP error %s', status => {

        const error = vi.fn();

        service.get(id).subscribe({ error });

        http.expectOne(
            `${base}/${id}`
        ).flush({}, {

            status,

            statusText: 'Request failed'
        });

        expect(error.mock.calls[0][0].status)
            .toBe(status);
    });
});
