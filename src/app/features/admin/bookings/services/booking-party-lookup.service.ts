import { businessRecordLabel, isBusinessRecordNumber } from '../../../../shared/utils/business-record-number.util';

import {
    Injectable,
    inject
} from '@angular/core';

import {
    HttpClient
} from '@angular/common/http';

import {
    Observable,
    catchError,
    defer,
    map,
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
    TENANT_PERMISSIONS,
    TenantPermissionCode
} from '../../../../core/auth/constants/tenant-permissions.constants';

import {
    withAuthenticationContext
} from '../../../../core/auth/context/authentication-context';

import {
    ProfessionalService
} from '../../professionals/services/professional.service';

import {
    isCatalogRecord,
    isCatalogUuid
} from '../../catalog/validators/catalog-response.validator';

import {
    BookingSessionSnapshot,
    requireBookingSession,
    assertBookingSession
} from '../utils/booking-session.util';

export type BookingPartyKind =
    | 'customer'
    | 'professional';

@Injectable({
    providedIn: 'root'
})
export class BookingPartyLookupService {

    private readonly http =
        inject(HttpClient);

    private readonly auth =
        inject(AuthService);

    private readonly permissions =
        inject(TenantPermissionService);

    private readonly professionals =
        inject(ProfessionalService);

    getName(
        kind: BookingPartyKind,
        id: string
    ): Observable<string> {

        return defer(() => {

            if (
                kind !== 'customer'
                && kind !== 'professional'
            ) {

                throw new Error(
                    'Tipo de identificação inválido.'
                );
            }

            if (!isCatalogUuid(id)) {

                throw new Error(
                    'Identificador inválido.'
                );
            }

            const session: BookingSessionSnapshot =
                requireBookingSession(this.auth);

            const identifier: string =
                id.toLowerCase();

            const permission: TenantPermissionCode =
                kind === 'customer'
                    ? TENANT_PERMISSIONS.CUSTOMERS_READ
                    : TENANT_PERMISSIONS.PROFESSIONALS_READ;

            this.assertAccess(session, permission);

            const request: Observable<unknown> =
                kind === 'customer'

                    ? this.http.get<unknown>(
                        `${environment.apiUrl}/customers/${identifier}`,
                        {
                            context:
                                withAuthenticationContext(
                                    'TENANT'
                                ),

                            observe: 'response'
                        }
                    ).pipe(

                        map(response => {

                            if (response.status !== 200) {

                                throw new Error(
                                    'Resposta de identificação inválida.'
                                );
                            }

                            return response.body;
                        })
                    )

                    : this.professionals.get(identifier);

            return request.pipe(

                map(value => {

                    this.assertAccess(
                        session,
                        permission
                    );

                    return this.readName(
                        value,
                        identifier
                    );
                }),

                catchError(() => {

                    this.assertAccess(
                        session,
                        permission
                    );

                    return throwError(
                        () => new Error(
                            'Identificação complementar indisponível.'
                        )
                    );
                })
            );
        });
    }

    private assertAccess(
        session: BookingSessionSnapshot,
        permission: TenantPermissionCode
    ): void {

        assertBookingSession(
            this.auth,
            session
        );

        if (
            !this.permissions.ready()
            || !this.permissions.hasAllPermissions([
                TENANT_PERMISSIONS.BOOKINGS_READ,
                permission
            ])
        ) {

            throw new Error(
                'Consulta complementar não autorizada.'
            );
        }
    }

    private readName(
        value: unknown,
        expectedId: string
    ): string {

        if (!isCatalogRecord(value)) {

            throw new Error(
                'Identificação inválida.'
            );
        }

        const id = value['id'];

        const fullName = value['fullName'];
        const number = value['recordNumber'];

        if (
            !isCatalogUuid(id)
            || id.toLowerCase() !== expectedId
            || (number !== undefined && !isBusinessRecordNumber(number))
            || typeof fullName !== 'string'
            || fullName.trim().length === 0
            || fullName.length > 250
        ) {

            throw new Error(
                'Identificação inconsistente.'
            );
        }

        return businessRecordLabel(number, fullName.trim());
    }
}
