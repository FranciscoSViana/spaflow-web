import { TestBed } from '@angular/core/testing';

import {
    provideHttpClient
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    describe,
    beforeEach,
    afterEach,
    it,
    expect
} from 'vitest';

import {
    environment
} from '../../../../environments/environment';

import {
    PublicWebsiteService
} from './public-website.service';

describe('PublicWebsiteService', () => {

    let service: PublicWebsiteService;

    let http: HttpTestingController;

    const baseUrl =
        `${environment.apiUrl}/website/public`;

    beforeEach(() => {

        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(PublicWebsiteService);

        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        http.verify();
    });

    it('should load the platform website', () => {

        service.getPlatform().subscribe();

        const request = http.expectOne(
            `${baseUrl}/platform`
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.headers.has('Authorization')
        ).toBe(false);

        request.flush({});
    });

    it('should load an establishment by slug', () => {

        service.getEstablishment('spa-da-lu').subscribe();

        const request = http.expectOne(
            `${baseUrl}/establishments/spa-da-lu`
        );

        expect(request.request.method).toBe('GET');

        request.flush({});
    });

    it('should encode the establishment slug', () => {

        service.getEstablishment('spa/test').subscribe();

        const request = http.expectOne(
            `${baseUrl}/establishments/spa%2Ftest`
        );

        request.flush({});
    });

    it('should load the directory with pagination', () => {

        service.getEstablishments({
            search: '',
            segment: null,
            page: 0,
            size: 12
        }).subscribe();

        const request = http.expectOne(
            req => req.url === `${baseUrl}/establishments`
        );

        expect(
            request.request.params.get('page')
        ).toBe('0');

        expect(
            request.request.params.get('size')
        ).toBe('12');

        expect(
            request.request.params.has('search')
        ).toBe(false);

        expect(
            request.request.params.has('segment')
        ).toBe(false);

        request.flush({
            content: [],
            page: 0,
            size: 12,
            hasNext: false
        });
    });

    it('should send the search and segment filters', () => {

        service.getEstablishments({
            search: '  São Paulo  ',
            segment: 'SPA',
            page: 1,
            size: 20
        }).subscribe();

        const request = http.expectOne(
            req => req.url === `${baseUrl}/establishments`
        );

        expect(
            request.request.params.get('search')
        ).toBe('São Paulo');

        expect(
            request.request.params.get('segment')
        ).toBe('SPA');

        expect(
            request.request.params.get('page')
        ).toBe('1');

        request.flush({
            content: [],
            page: 1,
            size: 20,
            hasNext: false
        });
    });
});
