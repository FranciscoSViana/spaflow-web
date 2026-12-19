import {
    describe,
    it,
    expect,
    beforeEach,
    afterEach,
    vi
} from 'vitest';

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
    firstValueFrom
} from 'rxjs';

import {
    AuthService
} from '../../../../core/auth/services/auth';

import {
    TenantPermissionService
} from '../../../../core/auth/services/tenant-permission.service';

import {
    TENANT_PERMISSIONS
} from '../../../../core/auth/constants/tenant-permissions.constants';

import {
    environment
} from '../../../../../environments/environment';

import {
    BookingCustomerSearchService,
    normalizeBookingCustomerPage
} from './booking-customer-search.service';

const customerId =
    '11111111-1111-4111-8111-111111111111';

const tenantId =
    '22222222-2222-4222-8222-222222222222';

const userId =
    '33333333-3333-4333-8333-333333333333';

const customer = {

    id: customerId,

    fullName: 'Maria Silva',

    phone: '11999999999',

    email: 'maria@example.test',

    notes: 'Private information'
};

function pageResponse() {

    return {

        content: [
            { ...customer }
        ],

        number: 0,

        size: 20,

        totalElements: 1,

        totalPages: 1,

        numberOfElements: 1,

        first: true,

        last: true,

        empty: false
    };
}

describe('NormalizeBookingCustomerPage', () => {

    it('normalizes customer options', () => {

        const result =
            normalizeBookingCustomerPage(
                pageResponse(),
                0,
                20
            );

        expect(result.content).toEqual([{

            id: customerId,

            fullName: 'Maria Silva',

            phone: '11999999999'
        }]);
    });

    it('does not retain private customer notes', () => {

        const result =
            normalizeBookingCustomerPage(
                pageResponse(),
                0,
                20
            );

        expect(result.content[0])
            .not.toHaveProperty('notes');

        expect(result.content[0])
            .not.toHaveProperty('email');
    });

    it('supports nested page metadata', () => {

        const result =
            normalizeBookingCustomerPage(
                {

                    content: [customer],

                    page: {

                        number: 0,

                        size: 20,

                        totalElements: 1,

                        totalPages: 1
                    }
                },
                0,
                20
            );

        expect(result.totalElements).toBe(1);
    });

    it('accepts empty pages', () => {

        const result =
            normalizeBookingCustomerPage(
                {

                    content: [],

                    number: 0,

                    size: 20,

                    totalElements: 0,

                    totalPages: 0
                },
                0,
                20
            );

        expect(result.empty).toBe(true);

        expect(result.first).toBe(true);

        expect(result.last).toBe(true);
    });

    it('rejects a mismatched page number', () => {

        expect(() =>
            normalizeBookingCustomerPage(
                pageResponse(),
                1,
                20
            )
        ).toThrow();
    });

    it('rejects a mismatched page size', () => {

        expect(() =>
            normalizeBookingCustomerPage(
                pageResponse(),
                0,
                10
            )
        ).toThrow();
    });

    it('rejects inconsistent total pages', () => {

        expect(() =>
            normalizeBookingCustomerPage(
                {
                    ...pageResponse(),
                    totalPages: 2
                },
                0,
                20
            )
        ).toThrow();
    });

    it('rejects inconsistent content length', () => {

        expect(() =>
            normalizeBookingCustomerPage(
                {
                    ...pageResponse(),
                    content: []
                },
                0,
                20
            )
        ).toThrow();
    });

    it('rejects duplicate customers', () => {

        expect(() =>
            normalizeBookingCustomerPage(
                {

                    ...pageResponse(),

                    content: [
                        customer,
                        customer
                    ],

                    totalElements: 2,

                    numberOfElements: 2
                },
                0,
                20
            )
        ).toThrow();
    });

    it('rejects invalid identifiers', () => {

        expect(() =>
            normalizeBookingCustomerPage(
                {
                    ...pageResponse(),
                    content: [{
                        ...customer,
                        id: 'invalid'
                    }]
                },
                0,
                20
            )
        ).toThrow();
    });

    it('rejects blank names', () => {

        expect(() =>
            normalizeBookingCustomerPage(
                {
                    ...pageResponse(),
                    content: [{
                        ...customer,
                        fullName: ' '
                    }]
                },
                0,
                20
            )
        ).toThrow();
    });

    it('rejects invalid phone numbers', () => {

        expect(() =>
            normalizeBookingCustomerPage(
                {
                    ...pageResponse(),
                    content: [{
                        ...customer,
                        phone: 'invalid'
                    }]
                },
                0,
                20
            )
        ).toThrow();
    });

    it('rejects inconsistent empty indicators', () => {

        expect(() =>
            normalizeBookingCustomerPage(
                {
                    ...pageResponse(),
                    empty: true
                },
                0,
                20
            )
        ).toThrow();
    });

    it('returns immutable data', () => {

        const result =
            normalizeBookingCustomerPage(
                pageResponse(),
                0,
                20
            );

        expect(Object.isFrozen(result)).toBe(true);

        expect(
            Object.isFrozen(result.content)
        ).toBe(true);

        expect(
            Object.isFrozen(result.content[0])
        ).toBe(true);
    });
});

describe('BookingCustomerSearchService', () => {

    let service: BookingCustomerSearchService;

    let http: HttpTestingController;

    let generation: number;

    let authorized: boolean;

    let authenticated: boolean;

    let busy: boolean;

    let ready: boolean;

    const endpoint =
        `${environment.apiUrl}/customers`;

    const hasAllPermissions = vi.fn(
        (_permissions: readonly string[]): boolean =>
            authorized
    );

    beforeEach(() => {

        generation = 1;

        authorized = true;

        authenticated = true;

        busy = false;

        ready = true;

        hasAllPermissions.mockClear();

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting(),

                {

                    provide: AuthService,

                    useValue: {

                        user: () => ({

                            tenantId,

                            userId,

                            role: 'TENANT_OWNER',

                            context: 'TENANT'
                        }),

                        generation: () => generation,

                        busy: () => busy,

                        isAuthenticated:
                            () => authenticated
                    }
                },

                {

                    provide: TenantPermissionService,

                    useValue: {

                        ready: () => ready,

                        hasAllPermissions
                    }
                }
            ]
        });

        service = TestBed.inject(
            BookingCustomerSearchService
        );

        http = TestBed.inject(
            HttpTestingController
        );
    });

    afterEach(() => {

        http.verify();
    });

    it('searches using server-side pagination', async () => {

        const result =
            firstValueFrom(
                service.search(' Maria ', 0, 20)
            );

        const request = http.expectOne(
            req => req.url === endpoint
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.params.get('search')
        ).toBe('Maria');

        expect(
            request.request.params.get('page')
        ).toBe('0');

        expect(
            request.request.params.get('size')
        ).toBe('20');

        expect(
            request.request.params.has('tenantId')
        ).toBe(false);

        request.flush(pageResponse());

        expect(
            (await result).content[0].id
        ).toBe(customerId);
    });

    it('requires all creation lookup permissions', async () => {

        const result =
            firstValueFrom(service.search());

        http.expectOne(
            req => req.url === endpoint
        ).flush(pageResponse());

        await result;

        expect(
            hasAllPermissions
        ).toHaveBeenCalledWith([

            TENANT_PERMISSIONS.BOOKINGS_READ,

            TENANT_PERMISSIONS.BOOKINGS_CREATE,

            TENANT_PERMISSIONS.CUSTOMERS_READ
        ]);
    });

    it('rejects unauthorized searches', async () => {

        authorized = false;

        await expect(
            firstValueFrom(service.search())
        ).rejects.toThrow();

        http.expectNone(
            req => req.url === endpoint
        );
    });

    it('rejects unavailable permissions', async () => {

        ready = false;

        await expect(
            firstValueFrom(service.search())
        ).rejects.toThrow();

        http.expectNone(
            req => req.url === endpoint
        );
    });

    it('rejects unauthenticated sessions', async () => {

        authenticated = false;

        await expect(
            firstValueFrom(service.search())
        ).rejects.toThrow();

        http.expectNone(
            req => req.url === endpoint
        );
    });

    it('rejects busy sessions', async () => {

        busy = true;

        await expect(
            firstValueFrom(service.search())
        ).rejects.toThrow();

        http.expectNone(
            req => req.url === endpoint
        );
    });

    it('rejects stale session responses', async () => {

        const result =
            firstValueFrom(service.search());

        const assertion =
            expect(result).rejects.toThrow();

        const request = http.expectOne(
            req => req.url === endpoint
        );

        generation = 2;

        request.flush(pageResponse());

        await assertion;
    });

    it('rejects responses after permission revocation', async () => {

        const result =
            firstValueFrom(service.search());

        const assertion =
            expect(result).rejects.toThrow();

        const request = http.expectOne(
            req => req.url === endpoint
        );

        authorized = false;

        request.flush(pageResponse());

        await assertion;
    });

    it.each([-1, 0.5, NaN])(
        'rejects invalid page %s',
        async (page: number) => {

            await expect(
                firstValueFrom(
                    service.search('', page)
                )
            ).rejects.toThrow();

            http.expectNone(
                req => req.url === endpoint
            );
        }
    );

    it.each([0, 101, 1.5])(
        'rejects invalid size %s',
        async (size: number) => {

            await expect(
                firstValueFrom(
                    service.search('', 0, size)
                )
            ).rejects.toThrow();

            http.expectNone(
                req => req.url === endpoint
            );
        }
    );

    it('rejects excessive search length', async () => {

        await expect(
            firstValueFrom(
                service.search('a'.repeat(151))
            )
        ).rejects.toThrow();

        http.expectNone(
            req => req.url === endpoint
        );
    });

    it('rejects malformed HTTP responses', async () => {

        const result =
            firstValueFrom(service.search());

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(
            req => req.url === endpoint
        ).flush({ invalid: true });

        await assertion;
    });

    it('propagates authorized HTTP failures', async () => {

        const result =
            firstValueFrom(service.search());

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
