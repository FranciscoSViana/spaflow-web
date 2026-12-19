import {
    signal
} from '@angular/core';

import {
    provideHttpClient
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    TestBed
} from '@angular/core/testing';

import {
    firstValueFrom,
    of
} from 'rxjs';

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
    AuthService
} from '../../../../core/auth/services/auth';

import {
    AUTHENTICATION_CONTEXT
} from '../../../../core/auth/context/authentication-context';

import {
    TenantPermissionService
} from '../../../../core/auth/services/tenant-permission.service';

import {
    TENANT_PERMISSIONS
} from '../../../../core/auth/constants/tenant-permissions.constants';

import {
    ProfessionalService
} from '../../professionals/services/professional.service';

import {
    BookingPartyLookupService
} from './booking-party-lookup.service';

describe('BookingPartyLookupService', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const id =
        '33333333-3333-4333-8333-333333333333';

    const endpoint =
        `${environment.apiUrl}/customers/${id}`;

    const generation = signal(1);

    const ready = signal(true);

    const granted = signal<readonly string[]>([]);

    const professionalGet = vi.fn();

    let service: BookingPartyLookupService;

    let http: HttpTestingController;

    beforeEach(() => {

        generation.set(1);

        ready.set(true);

        granted.set([

            TENANT_PERMISSIONS.BOOKINGS_READ,

            TENANT_PERMISSIONS.CUSTOMERS_READ,

            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ]);

        professionalGet.mockReset();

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

                            context: 'TENANT',

                            role: 'TENANT_OWNER'
                        }),

                        generation: () => generation(),

                        busy: () => false,

                        isAuthenticated: () => true
                    }
                },

                {

                    provide: TenantPermissionService,

                    useValue: {

                        ready: () => ready(),

                        hasAllPermissions:
                            (permissions: readonly string[]) =>

                                permissions.every(
                                    permission =>
                                        granted().includes(permission)
                                )
                    }
                },

                {

                    provide: ProfessionalService,

                    useValue: {
                        get: professionalGet
                    }
                }
            ]
        });

        service = TestBed.inject(
            BookingPartyLookupService
        );

        http = TestBed.inject(
            HttpTestingController
        );
    });

    afterEach(() => {

        http.verify();
    });

    it('requests the customer in TENANT context and returns only the name', async () => {

        const promise = firstValueFrom(
            service.getName('customer', id)
        );

        const request = http.expectOne(endpoint);

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush({

            id,

            fullName: 'Cliente Homologacao',

            email: 'example@spaflow.test',

            phone: '000000'
        });

        await expect(promise).resolves.toBe(
            'Cliente Homologacao'
        );
    });

    it('rejects a different customer identifier', async () => {

        const promise = firstValueFrom(
            service.getName('customer', id)
        );

        const result = expect(promise).rejects.toThrow();

        http.expectOne(endpoint).flush({

            id: userId,

            fullName: 'Outro cliente'
        });

        await result;
    });

    it('rejects an empty name', async () => {

        const promise = firstValueFrom(
            service.getName('customer', id)
        );

        const result = expect(promise).rejects.toThrow();

        http.expectOne(endpoint).flush({

            id,

            fullName: '  '
        });

        await result;
    });

    it('does not query customers when permission is missing', async () => {

        granted.set([
            TENANT_PERMISSIONS.BOOKINGS_READ
        ]);

        await expect(firstValueFrom(

            service.getName('customer', id)

        )).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('requires the booking read permission', async () => {

        granted.set([
            TENANT_PERMISSIONS.CUSTOMERS_READ
        ]);

        await expect(firstValueFrom(

            service.getName('customer', id)

        )).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('does not query before effective permissions are ready', async () => {

        ready.set(false);

        await expect(firstValueFrom(

            service.getName('customer', id)

        )).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('rejects a customer response after a session change', async () => {

        const promise = firstValueFrom(
            service.getName('customer', id)
        );

        const result = expect(promise).rejects.toThrow();

        const request = http.expectOne(endpoint);

        generation.set(2);

        request.flush({

            id,

            fullName: 'Cliente antigo'
        });

        await result;
    });

    it('rejects a customer response after permission revocation', async () => {

        const promise = firstValueFrom(
            service.getName('customer', id)
        );

        const result = expect(promise).rejects.toThrow();

        const request = http.expectOne(endpoint);

        granted.set([
            TENANT_PERMISSIONS.BOOKINGS_READ
        ]);

        request.flush({

            id,

            fullName: 'Cliente'
        });

        await result;
    });

    it('sanitizes HTTP errors', async () => {

        const promise = firstValueFrom(
            service.getName('customer', id)
        );

        const result = expect(promise).rejects.toThrow(
            'Identificação complementar indisponível.'
        );

        http.expectOne(endpoint).flush(

            { message: 'internal information' },

            {
                status: 403,
                statusText: 'Forbidden'
            }
        );

        await result;
    });

    it('reuses the professional service', async () => {

        professionalGet.mockReturnValue(of({

            id,

            fullName: 'Ana Oliveira'
        }));

        await expect(firstValueFrom(

            service.getName('professional', id)

        )).resolves.toBe('Ana Oliveira');

        expect(
            professionalGet
        ).toHaveBeenCalledWith(id);
    });

    it('does not query professionals without permission', async () => {

        granted.set([
            TENANT_PERMISSIONS.BOOKINGS_READ
        ]);

        await expect(firstValueFrom(

            service.getName('professional', id)

        )).rejects.toThrow();

        expect(
            professionalGet
        ).not.toHaveBeenCalled();
    });

    it('rejects invalid identifiers without making HTTP requests', async () => {

        await expect(firstValueFrom(

            service.getName('customer', '../invalid')

        )).rejects.toThrow();

        http.expectNone(endpoint);
    });
});
