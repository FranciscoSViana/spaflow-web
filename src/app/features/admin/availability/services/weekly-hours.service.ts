import {
    Injectable,
    inject
} from '@angular/core';

import {
    HttpClient,
    HttpParams,
    HttpResponse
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
    isAvailabilityDay
} from '../models/availability-day.model';

import {
    WeeklyHours
} from '../models/weekly-hours.model';

import {
    WeeklyHoursRequest
} from '../requests/weekly-hours.request';

import {
    UpdateWeeklyHoursRequest
} from '../requests/update-weekly-hours.request';

import {
    WeeklyHoursQueryRequest
} from '../requests/weekly-hours-query.request';

import {
    compareAvailabilityLocalTimes,
    isAvailabilityLocalTime,
    normalizeAvailabilityLocalTime
} from '../utils/availability-date.util';

import {
    AvailabilitySessionSnapshot,
    requireAvailabilitySession,
    assertAvailabilitySession
} from '../utils/availability-session.util';

import {
    normalizeWeeklyHours,
    normalizeWeeklyHoursList
} from '../validators/availability-response.validator';

@Injectable({
    providedIn: 'root'
})
export class WeeklyHoursService {

    private readonly http = inject(HttpClient);

    private readonly auth = inject(AuthService);

    private readonly endpoint =
        `${environment.apiUrl}/availability/weekly-hours`;

    list(
        query: WeeklyHoursQueryRequest
    ): Observable<readonly WeeklyHours[]> {

        return defer(() => {

            const session =
                requireAvailabilitySession(this.auth);

            const professionalId =
                this.requireProfessional(query.professionalId);

            let params = new HttpParams();

            if (professionalId !== null) {

                params = params.set(
                    'professionalId',
                    professionalId
                );
            }

            const day = query.dayOfWeek;

            if (day !== undefined) {

                if (!isAvailabilityDay(day)) {
                    throw new Error('Dia da semana inválido.');
                }

                params = params.set('dayOfWeek', day);
            }

            return this.http.get<unknown>(
                this.endpoint,
                {
                    params,
                    context: withAuthenticationContext('TENANT'),
                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    this.validateResponse(
                        response,
                        200,
                        session
                    );

                    const result =
                        normalizeWeeklyHoursList(
                            response.body,
                            session.tenantId,
                            professionalId
                        );

                    if (
                        day !== undefined
                        && result.some(
                            hours => hours.dayOfWeek !== day
                        )
                    ) {
                        throw new Error(
                            'Dia da semana inconsistente na resposta.'
                        );
                    }

                    return result;
                })
            );
        });
    }

    get(id: string): Observable<WeeklyHours> {

        return defer(() => {

            const session =
                requireAvailabilitySession(this.auth);

            const identifier =
                this.requireIdentifier(id);

            return this.http.get<unknown>(
                `${this.endpoint}/${identifier}`,
                {
                    context: withAuthenticationContext('TENANT'),
                    observe: 'response'
                }
            ).pipe(

                map(response =>

                    this.readHours(
                        response,
                        200,
                        session,
                        identifier
                    )
                )
            );
        });
    }

    create(
        request: WeeklyHoursRequest
    ): Observable<WeeklyHours> {

        return defer(() => {

            const session =
                requireAvailabilitySession(this.auth);

            const payload: WeeklyHoursRequest =
                Object.freeze({

                    professionalId:
                        this.requireProfessional(
                            request.professionalId
                        ),

                    ...this.normalizeHours(request)

                });

            return this.http.post<unknown>(
                this.endpoint,
                payload,
                {
                    context: withAuthenticationContext('TENANT'),
                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    const result = this.readHours(
                        response,
                        201,
                        session
                    );

                    if (
                        (result.professionalId?.toLowerCase() ?? null)
                        !== payload.professionalId
                    ) {
                        throw new Error(
                            'Profissional inconsistente na resposta.'
                        );
                    }

                    this.assertHours(result, payload);

                    return result;
                })
            );
        });
    }

    update(
        id: string,
        request: UpdateWeeklyHoursRequest
    ): Observable<WeeklyHours> {

        return defer(() => {

            const session =
                requireAvailabilitySession(this.auth);

            const identifier =
                this.requireIdentifier(id);

            const payload =
                this.normalizeHours(request);

            return this.http.put<unknown>(
                `${this.endpoint}/${identifier}`,
                payload,
                {
                    context: withAuthenticationContext('TENANT'),
                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    const result = this.readHours(
                        response,
                        200,
                        session,
                        identifier
                    );

                    this.assertHours(result, payload);

                    return result;
                })
            );
        });
    }

    delete(id: string): Observable<void> {

        return defer(() => {

            const session =
                requireAvailabilitySession(this.auth);

            const identifier =
                this.requireIdentifier(id);

            return this.http.delete<unknown>(
                `${this.endpoint}/${identifier}`,
                {
                    context: withAuthenticationContext('TENANT'),
                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    this.validateResponse(
                        response,
                        204,
                        session
                    );

                    if (response.body !== null) {
                        throw new Error(
                            'Resposta de exclusão inválida.'
                        );
                    }
                })
            );
        });
    }

    private requireIdentifier(
        value: unknown
    ): string {

        if (!isCatalogUuid(value)) {
            throw new Error(
                'Identificador de horário inválido.'
            );
        }

        return value.toLowerCase();
    }

    private requireProfessional(
        value: unknown
    ): string | null {

        if (value === null) {
            return null;
        }

        if (!isCatalogUuid(value)) {
            throw new Error(
                'Identificador de profissional inválido.'
            );
        }

        return value.toLowerCase();
    }

    private normalizeHours(
        request: UpdateWeeklyHoursRequest
    ): UpdateWeeklyHoursRequest {

        if (
            !request
            || !isAvailabilityDay(request.dayOfWeek)
            || !isAvailabilityLocalTime(request.start)
            || !isAvailabilityLocalTime(request.end)
            || compareAvailabilityLocalTimes(
                request.start,
                request.end
            ) >= 0
        ) {
            throw new Error(
                'Horário semanal inválido.'
            );
        }

        return Object.freeze({

            dayOfWeek: request.dayOfWeek,

            start:
                normalizeAvailabilityLocalTime(
                    request.start
                ),

            end:
                normalizeAvailabilityLocalTime(
                    request.end
                )

        });
    }

    private validateResponse(
        response: HttpResponse<unknown>,
        expectedStatus: number,
        session: AvailabilitySessionSnapshot
    ): void {

        assertAvailabilitySession(
            this.auth,
            session
        );

        if (response.status !== expectedStatus) {
            throw new Error(
                'Status HTTP inesperado.'
            );
        }
    }

    private readHours(
        response: HttpResponse<unknown>,
        expectedStatus: number,
        session: AvailabilitySessionSnapshot,
        expectedId?: string
    ): WeeklyHours {

        this.validateResponse(
            response,
            expectedStatus,
            session
        );

        return normalizeWeeklyHours(
            response.body,
            session.tenantId,
            expectedId
        );
    }

    private assertHours(
        result: WeeklyHours,
        request: UpdateWeeklyHoursRequest
    ): void {

        if (
            result.dayOfWeek !== request.dayOfWeek
            || compareAvailabilityLocalTimes(
                result.start,
                request.start
            ) !== 0
            || compareAvailabilityLocalTimes(
                result.end,
                request.end
            ) !== 0
        ) {
            throw new Error(
                'Horário retornado incompatível com a solicitação.'
            );
        }
    }
}
