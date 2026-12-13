import { TestBed } from '@angular/core/testing';

import {
    HttpErrorResponse,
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
} from '../../../../environments/environment';

import {
    AUTHENTICATION_CONTEXT
} from '../../../core/auth/context/authentication-context';

import {
    CreatePlatformTenantRequest,
    PlatformTenant,
    PlatformTenantPage
} from '../models/platform-tenant';

import {
    PlatformTenantService
} from './platform-tenant';

describe('PlatformTenantService', () => {

    let service: PlatformTenantService;
    let http: HttpTestingController;

    const baseUrl =
        `${environment.apiUrl}/admin/tenants`;

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const tenant: PlatformTenant = {
        id: tenantId,
        name: 'Spa da Lu',
        slug: 'spa-da-lu',
        status: 'ACTIVE',
        timezone: 'America/Sao_Paulo',
        createdAt: '2026-12-01T12:00:00Z',
        updatedAt: '2026-12-01T12:00:00Z'
    };

    const page: PlatformTenantPage = {
        content: [tenant],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1
    };

    const createRequest: CreatePlatformTenantRequest = {
        name: 'Spa da Lu',
        slug: 'spa-da-lu',
        timezone: 'America/Sao_Paulo'
    };

    beforeEach(() => {

        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(
            PlatformTenantService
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

    it('should list tenants using default pagination', () => {

        const next = vi.fn();

        service.list().subscribe({ next });

        const request = http.expectOne(
            `${baseUrl}?page=0&size=10`
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('PLATFORM');

        request.flush(page);

        expect(next).toHaveBeenCalledExactlyOnceWith(
            page
        );
    });

    it('should list tenants using requested pagination', () => {

        service.list({
            page: 2,
            size: 20
        }).subscribe();

        const request = http.expectOne(
            `${baseUrl}?page=2&size=20`
        );

        expect(
            request.request.params.get('page')
        ).toBe('2');

        expect(
            request.request.params.get('size')
        ).toBe('20');

        request.flush({
            ...page,
            page: 2,
            size: 20
        });
    });

    it.each([
        { page: -1, size: 10 },
        { page: 1.5, size: 10 },
        { page: 0, size: 0 },
        { page: 0, size: -1 },
        { page: 0, size: 1.5 },
        { page: NaN, size: 10 },
        { page: 0, size: Infinity }
    ])(
        'should reject invalid pagination %j',
        query => {

            const error = vi.fn();

            service.list(query).subscribe({
                error
            });

            http.expectNone(() => true);

            expect(error).toHaveBeenCalledTimes(1);
        }
    );

    it('should return an empty page', () => {

        const next = vi.fn();

        service.list().subscribe({ next });

        const emptyPage: PlatformTenantPage = {
            content: [],
            page: 0,
            size: 10,
            totalElements: 0,
            totalPages: 0
        };

        http.expectOne(
            `${baseUrl}?page=0&size=10`
        ).flush(emptyPage);

        expect(next).toHaveBeenCalledExactlyOnceWith(
            emptyPage
        );
    });

    it('should find a tenant by identifier', () => {

        const next = vi.fn();

        service.findById(tenantId).subscribe({
            next
        });

        const request = http.expectOne(
            `${baseUrl}/${tenantId}`
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('PLATFORM');

        request.flush(tenant);

        expect(next).toHaveBeenCalledExactlyOnceWith(
            tenant
        );
    });

    const invalidIds = [
        '',
        ' ',
        'invalid-uuid',
        '../another-tenant',
        `${tenantId}/settings`,
        `${tenantId}?admin=true`,
        `${tenantId}#fragment`,
        `%2e%2e/${tenantId}`
    ];

    it.each(invalidIds)(
        'should reject invalid tenant identifier %j',
        id => {

            const error = vi.fn();

            service.findById(id).subscribe({
                error
            });

            http.expectNone(() => true);

            expect(error).toHaveBeenCalledTimes(1);
        }
    );

    it('should create a tenant', () => {

        const next = vi.fn();

        service.create(createRequest).subscribe({
            next
        });

        const request = http.expectOne(baseUrl);

        expect(request.request.method).toBe('POST');

        expect(request.request.body).toEqual(
            createRequest
        );

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('PLATFORM');

        request.flush(tenant, {
            status: 201,
            statusText: 'Created'
        });

        expect(next).toHaveBeenCalledExactlyOnceWith(
            tenant
        );

        http.expectNone(
            `${baseUrl}/${tenantId}/access/provision`
        );
    });

    it('should trim external whitespace from creation fields', () => {

        service.create({
            name: '  Spa da Lu  ',
            slug: '  spa-da-lu  ',
            timezone: '  America/Sao_Paulo  '
        }).subscribe();

        const request = http.expectOne(baseUrl);

        expect(request.request.body).toEqual(
            createRequest
        );

        request.flush(tenant);
    });

    it.each([
        { ...createRequest, name: '' },
        { ...createRequest, name: '   ' },
        { ...createRequest, slug: '' },
        { ...createRequest, slug: '   ' },
        { ...createRequest, timezone: '' },
        { ...createRequest, timezone: '   ' },
        { ...createRequest, name: 'a'.repeat(151) },
        { ...createRequest, slug: 'a'.repeat(101) },
        { ...createRequest, timezone: 'a'.repeat(61) }
    ])(
        'should reject invalid creation request %j',
        body => {

            const error = vi.fn();

            service.create(body).subscribe({
                error
            });

            http.expectNone(() => true);

            expect(error).toHaveBeenCalledTimes(1);
        }
    );

    it('should provision tenant access', () => {

        const next = vi.fn();

        service.provisionAccess(tenantId).subscribe({
            next
        });

        const request = http.expectOne(
            `${baseUrl}/${tenantId}/access/provision`
        );

        expect(request.request.method).toBe('POST');

        expect(request.request.body).toBeNull();

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('PLATFORM');

        request.flush(null, {
            status: 204,
            statusText: 'No Content'
        });

        expect(next).toHaveBeenCalledTimes(1);
    });

    it.each(invalidIds)(
        'should reject invalid provisioning identifier %j',
        id => {

            const error = vi.fn();

            service.provisionAccess(id).subscribe({
                error
            });

            http.expectNone(() => true);

            expect(error).toHaveBeenCalledTimes(1);
        }
    );

    it.each([
        400,
        401,
        403,
        404,
        409,
        429,
        500
    ])(
        'should propagate HTTP error %s',
        status => {

            const error = vi.fn();

            service.findById(tenantId).subscribe({
                error
            });

            http.expectOne(
                `${baseUrl}/${tenantId}`
            ).flush(
                {
                    message: 'Backend error'
                },
                {
                    status,
                    statusText: 'Request failed'
                }
            );

            expect(error).toHaveBeenCalledTimes(1);

            const result =
                error.mock.calls[0][0] as HttpErrorResponse;

            expect(result.status).toBe(status);
        }
    );

    it('should not manually attach an authorization header', () => {

        service.list().subscribe();

        const request = http.expectOne(
            `${baseUrl}?page=0&size=10`
        );

        expect(
            request.request.headers.has('Authorization')
        ).toBe(false);

        request.flush(page);
    });
});
