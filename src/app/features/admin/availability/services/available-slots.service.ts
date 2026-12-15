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
    map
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
    isCatalogUuid
} from '../../catalog/validators/catalog-response.validator';

import {
    AvailableSlot
} from '../models/available-slot.model';

import {
    AVAILABILITY_POLICY
} from '../models/availability-policy.model';

import {
    AvailableSlotsQueryRequest
} from '../requests/available-slots-query.request';

import {
    isAvailabilityLocalDate
} from '../utils/availability-date.util';

import {
    requireAvailabilitySession,
    assertAvailabilitySession
} from '../utils/availability-session.util';

import {
    normalizeAvailableSlotList
} from '../validators/availability-response.validator';

@Injectable({
    providedIn: 'root'
})
export class AvailableSlotsService {

    private readonly http = inject(HttpClient);

    private readonly auth = inject(AuthService);

    private readonly endpoint =
        `${environment.apiUrl}/availability/slots`;

    list(
        query: AvailableSlotsQueryRequest
    ): Observable<readonly AvailableSlot[]> {

        return defer(() => {

            const session =
                requireAvailabilitySession(this.auth);

            if (
                !query
                || !isCatalogUuid(query.professionalId)
                || !isAvailabilityLocalDate(query.date)
            ) {
                throw new Error(
                    'Consulta de disponibilidade inválida.'
                );
            }

            const duration =
                this.requireInteger(
                    query.durationMinutes,
                    AVAILABILITY_POLICY.MIN_DURATION_MINUTES,
                    AVAILABILITY_POLICY.MAX_DURATION_MINUTES
                );

            const before =
                this.requireInteger(
                    query.bufferBeforeMinutes === undefined
                        ? 0
                        : query.bufferBeforeMinutes,
                    AVAILABILITY_POLICY.MIN_BUFFER_MINUTES,
                    AVAILABILITY_POLICY.MAX_BUFFER_MINUTES
                );

            const after =
                this.requireInteger(
                    query.bufferAfterMinutes === undefined
                        ? 0
                        : query.bufferAfterMinutes,
                    AVAILABILITY_POLICY.MIN_BUFFER_MINUTES,
                    AVAILABILITY_POLICY.MAX_BUFFER_MINUTES
                );

            const step =
                this.requireInteger(
                    query.stepMinutes === undefined
                        ? AVAILABILITY_POLICY.DEFAULT_SLOT_STEP_MINUTES
                        : query.stepMinutes,
                    AVAILABILITY_POLICY.MIN_SLOT_STEP_MINUTES,
                    AVAILABILITY_POLICY.MAX_SLOT_STEP_MINUTES
                );

            const occupied =
                duration + before + after;

            if (
                occupied <
                AVAILABILITY_POLICY.MIN_OCCUPIED_MINUTES
                || occupied >
                AVAILABILITY_POLICY.MAX_OCCUPIED_MINUTES
            ) {
                throw new Error(
                    'Duração total de ocupação inválida.'
                );
            }

            const params = new HttpParams()

                .set(
                    'professionalId',
                    query.professionalId.toLowerCase()
                )

                .set('date', query.date)

                .set('durationMinutes', duration)

                .set('bufferBeforeMinutes', before)

                .set('bufferAfterMinutes', after)

                .set('stepMinutes', step);

            return this.http.get<unknown>(
                this.endpoint,
                {
                    params,
                    context: withAuthenticationContext('TENANT'),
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
                            'Status HTTP de disponibilidade inesperado.'
                        );
                    }

                    return normalizeAvailableSlotList(
                        response.body,
                        duration
                    );
                })
            );
        });
    }

    private requireInteger(
        value: unknown,
        minimum: number,
        maximum: number
    ): number {

        if (
            typeof value !== 'number'
            || !Number.isSafeInteger(value)
            || value < minimum
            || value > maximum
        ) {
            throw new Error(
                'Parâmetro numérico de disponibilidade inválido.'
            );
        }

        return value;
    }
}
