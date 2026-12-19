import { isBusinessRecordNumber } from '../../../../shared/utils/business-record-number.util';

import {
    Injectable,
    inject
} from '@angular/core';

import {
    HttpClient,
    HttpParams
} from '@angular/common/http';

import {
    Observable,
    defer,
    map,
    catchError,
    throwError
} from 'rxjs';

import {
    environment
} from '../../../../../environments/environment';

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
    withAuthenticationContext
} from '../../../../core/auth/context/authentication-context';

import {
    isCatalogRecord,
    isCatalogUuid
} from '../../catalog/validators/catalog-response.validator';

import {
    BookingCustomerOption,
    BookingCustomerOptionPage
} from '../models/booking-customer-option.model';

import {
    BookingSessionSnapshot,
    requireBookingSession,
    assertBookingSession
} from '../utils/booking-session.util';

export function normalizeBookingCustomerPage(
    value: unknown,
    expectedPage: number,
    expectedSize: number
): BookingCustomerOptionPage {

    if (
        !isCatalogRecord(value)
        || !Array.isArray(value['content'])
        || !Number.isSafeInteger(expectedPage)
        || expectedPage < 0
        || !Number.isSafeInteger(expectedSize)
        || expectedSize < 1
        || expectedSize > 100
    ) {
        throw new Error(
            'Página de clientes inválida.'
        );
    }

    const metadata = isCatalogRecord(value['page'])
        ? value['page']
        : value;

    const number = metadata['number'];

    const size = metadata['size'];

    const totalElements = metadata['totalElements'];

    const totalPages = metadata['totalPages'];

    if (
        number !== expectedPage
        || size !== expectedSize
        || typeof totalElements !== 'number'
        || !Number.isSafeInteger(totalElements)
        || totalElements < 0
        || typeof totalPages !== 'number'
        || !Number.isSafeInteger(totalPages)
        || totalPages < 0
        || totalPages !== Math.ceil(
            totalElements / expectedSize
        )
    ) {
        throw new Error(
            'Metadados de clientes inconsistentes.'
        );
    }

    const expectedLength: number =
        Math.min(
            expectedSize,
            Math.max(
                0,
                totalElements - expectedPage * expectedSize
            )
        );

    if (value['content'].length !== expectedLength) {
        throw new Error(
            'Quantidade de clientes inconsistente.'
        );
    }

    const identifiers = new Set<string>();

    const content: BookingCustomerOption[] =
        value['content'].map(
            (item: unknown): BookingCustomerOption => {

                if (!isCatalogRecord(item)) {
                    throw new Error(
                        'Cliente inválido.'
                    );
                }

                const id = item['id'];

                const fullName = item['fullName'];
                const number = item['recordNumber'];

                const phone = item['phone'];

                if (
                    !isCatalogUuid(id)
                    || (number !== undefined && !isBusinessRecordNumber(number))
                    || typeof fullName !== 'string'
                    || fullName.trim().length === 0
                    || fullName.length > 150
                    || typeof phone !== 'string'
                    || !/^\+?[0-9]{10,15}$/.test(phone)
                ) {
                    throw new Error(
                        'Identificação de cliente inválida.'
                    );
                }

                const normalizedId: string =
                    id.toLowerCase();

                if (identifiers.has(normalizedId)) {
                    throw new Error(
                        'Cliente duplicado na resposta.'
                    );
                }

                identifiers.add(normalizedId);

                return Object.freeze({

                    id: normalizedId,
                    ...(number === undefined ? {} : { recordNumber: number as string }),

                    fullName: fullName.trim(),

                    phone
                });
            }
        );

    const first: boolean =
        expectedPage === 0;

    const last: boolean =
        expectedPage + 1 >= totalPages;

    const empty: boolean =
        content.length === 0;

    const flags: Readonly<Record<string, boolean>> = {

        first,

        last,

        empty
    };

    for (const [key, expected] of Object.entries(flags)) {

        if (
            key in value
            && value[key] !== expected
        ) {
            throw new Error(
                'Indicadores de paginação inconsistentes.'
            );
        }
    }

    if (
        'numberOfElements' in value
        && value['numberOfElements'] !== content.length
    ) {
        throw new Error(
            'Quantidade de elementos inconsistente.'
        );
    }

    return Object.freeze({

        content: Object.freeze(content),

        number: expectedPage,

        size: expectedSize,

        totalElements,

        totalPages,

        first,

        last,

        empty
    });
}

@Injectable({
    providedIn: 'root'
})
export class BookingCustomerSearchService {

    private readonly http =
        inject(HttpClient);

    private readonly auth =
        inject(AuthService);

    private readonly permissions =
        inject(TenantPermissionService);

    private readonly endpoint =
        `${environment.apiUrl}/customers`;

    search(
        search: string = '',
        page: number = 0,
        size: number = 20
    ): Observable<BookingCustomerOptionPage> {

        return defer(() => {

            const session: BookingSessionSnapshot =
                requireBookingSession(this.auth);

            this.assertAccess(session);

            if (
                typeof search !== 'string'
                || search.length > 150
                || !Number.isSafeInteger(page)
                || page < 0
                || page > 2147483647
                || !Number.isSafeInteger(size)
                || size < 1
                || size > 100
            ) {
                throw new Error(
                    'Pesquisa de clientes inválida.'
                );
            }

            const params = new HttpParams()

                .set('search', search.trim())

                .set('page', page)

                .set('size', size);

            return this.http.get<unknown>(
                this.endpoint,
                {
                    params,

                    context:
                        withAuthenticationContext(
                            'TENANT'
                        ),

                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    this.assertAccess(session);

                    if (response.status !== 200) {
                        throw new Error(
                            'Resposta de clientes inesperada.'
                        );
                    }

                    return normalizeBookingCustomerPage(
                        response.body,
                        page,
                        size
                    );
                }),

                catchError((error: unknown) => {

                    this.assertAccess(session);

                    return throwError(() => error);
                })
            );
        });
    }

    private assertAccess(
        session: BookingSessionSnapshot
    ): void {

        assertBookingSession(
            this.auth,
            session
        );

        if (
            !this.permissions.ready()
            || !this.permissions.hasAllPermissions([

                TENANT_PERMISSIONS.BOOKINGS_READ,

                TENANT_PERMISSIONS.BOOKINGS_CREATE,

                TENANT_PERMISSIONS.CUSTOMERS_READ
            ])
        ) {
            throw new Error(
                'Pesquisa de clientes não autorizada.'
            );
        }
    }
}
