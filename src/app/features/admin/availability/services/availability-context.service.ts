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
    withAuthenticationContext
} from '../../../../core/auth/context/authentication-context';

import {
    isCatalogRecord,
    isCatalogUuid
} from '../../catalog/validators/catalog-response.validator';

import {
    AvailabilityContext
} from '../models/availability-context.model';

import {
    isValidAvailabilityTimeZone
} from '../utils/availability-date.util';

import {
    requireAvailabilitySession,
    assertAvailabilitySession
} from '../utils/availability-session.util';

@Injectable({
    providedIn: 'root'
})
export class AvailabilityContextService {

    private readonly http = inject(HttpClient);

    private readonly auth = inject(AuthService);

    private readonly endpoint =
        `${environment.apiUrl}/availability/context`;

    get(): Observable<AvailabilityContext> {

        return defer(() => {

            const session =
                requireAvailabilitySession(this.auth);

            return this.http.get<unknown>(
                this.endpoint,
                {
                    context: withAuthenticationContext(
                        'TENANT'
                    ),
                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    assertAvailabilitySession(
                        this.auth,
                        session
                    );

                    if (response.status !== 200) {

                        throw new Error(
                            'Status HTTP de contexto temporal inesperado.'
                        );
                    }

                    return this.normalizeResponse(
                        response.body,
                        session.tenantId
                    );
                }),

                catchError((error: unknown) => {

                    assertAvailabilitySession(
                        this.auth,
                        session
                    );

                    return throwError(() => error);
                })
            );
        });
    }

    private normalizeResponse(
        value: unknown,
        expectedTenantId: string
    ): AvailabilityContext {

        if (!isCatalogRecord(value)) {

            throw new Error(
                'Contexto temporal inválido.'
            );
        }

        const tenantId = value['tenantId'];

        const timezone = value['timezone'];

        if (
            !isCatalogUuid(tenantId)
            || tenantId.toLowerCase() !== expectedTenantId
        ) {

            throw new Error(
                'Estabelecimento inconsistente no contexto temporal.'
            );
        }

        if (
            typeof timezone !== 'string'
            || timezone.length === 0
            || timezone.length > 60
            || timezone !== timezone.trim()
            || !isValidAvailabilityTimeZone(timezone)
        ) {

            throw new Error(
                'Timezone do estabelecimento inválido.'
            );
        }

        return Object.freeze({

            tenantId: tenantId.toLowerCase(),

            timezone
        });
    }
}
