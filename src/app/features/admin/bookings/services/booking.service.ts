import { BookingRescheduleHistory } from '../models/booking-reschedule-history.model';
import {
    Injectable,
    inject
} from '@angular/core';

import {
    HttpClient,
    HttpHeaders,
    HttpParams,
    HttpResponse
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
    isCatalogUuid
} from '../../catalog/validators/catalog-response.validator';

import {
    Booking
} from '../models/booking.model';

import {
    BookingStatus
} from '../models/booking-status.model';

import {
    BookingStatusHistory
} from '../models/booking-status-history.model';

import {
    BookingCreationResult
} from '../models/booking-creation-result.model';

import {
    BookingQueryRequest
} from '../requests/booking-query.request';

import {
    CreateBookingRequest
} from '../requests/create-booking.request';

import {
    CancelBookingRequest
} from '../requests/cancel-booking.request';

import {
    RescheduleBookingRequest
} from '../requests/reschedule-booking.request';

import {
    normalizeBookingQuery,
    normalizeCreateBookingRequest,
    normalizeCancelBookingRequest,
    normalizeRescheduleBookingRequest,
    requireBookingIdempotencyKey
} from '../validators/booking-request.validator';

import {
    normalizeBooking,
    normalizeBookingList,
    normalizeBookingStatusHistoryList,
    normalizeBookingRescheduleHistoryList
} from '../validators/booking-response.validator';

import {
    BookingSessionSnapshot,
    requireBookingSession,
    assertBookingSession
} from '../utils/booking-session.util';

type BookingAction =
    | 'confirm'
    | 'cancel'
    | 'complete'
    | 'no-show'
    | 'reschedule';

@Injectable({
    providedIn: 'root'
})
export class BookingService {

    private readonly http = inject(HttpClient);

    private readonly auth = inject(AuthService);

    private readonly endpoint: string =
        `${environment.apiUrl}/bookings`;

    // =============================================
    // CONSULTAS
    // =============================================

    list(
        query: BookingQueryRequest = {}
    ): Observable<readonly Booking[]> {

        return this.execute(session => {

            const normalized =
                normalizeBookingQuery(query);

            let params = new HttpParams();

            const filters = [
                'customerId',
                'professionalId',
                'customerRecordNumber',
                'professionalRecordNumber',
                'status',
                'from',
                'to'
            ] as const;

            for (const filter of filters) {

                const value = normalized[filter];

                if (value !== undefined && value !== null) {

                    params = params.set(
                        filter,
                        value
                    );
                }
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

                    const body =
                        this.requireResponse(response, [200]);

                    const bookings =
                        normalizeBookingList(
                            body,
                            session.tenantId
                        );

                    this.validateListFilters(
                        bookings,
                        normalized
                    );

                    return bookings;
                })
            );
        });
    }

    get(
        id: string
    ): Observable<Booking> {

        return this.execute(session => {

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

                    normalizeBooking(
                        this.requireResponse(response, [200]),
                        session.tenantId,
                        identifier
                    )
                )
            );
        });
    }

    history(
        id: string
    ): Observable<readonly BookingStatusHistory[]> {

        return this.execute(session => {

            const identifier =
                this.requireIdentifier(id);

            return this.http.get<unknown>(
                `${this.endpoint}/${identifier}/history`,
                {
                    context: withAuthenticationContext('TENANT'),
                    observe: 'response'
                }
            ).pipe(

                map(response =>

                    normalizeBookingStatusHistoryList(
                        this.requireResponse(response, [200]),
                        session.tenantId,
                        identifier
                    )
                )
            );
        });
    }

    reschedules(id: string): Observable<readonly BookingRescheduleHistory[]> {
        return this.execute(_session => {
            const identifier = this.requireIdentifier(id);
            return this.http.get<unknown>(
                `${this.endpoint}/${identifier}/reschedules`,
                { context: withAuthenticationContext('TENANT'), observe: 'response' }
            ).pipe(map(response => normalizeBookingRescheduleHistoryList(
                this.requireResponse(response, [200]), identifier
            )));
        });
    }

    // =============================================
    // CRIACAO IDEMPOTENTE
    // =============================================

    create(
        request: CreateBookingRequest,
        idempotencyKey: string
    ): Observable<BookingCreationResult> {

        return this.execute(session => {

            const normalized =
                normalizeCreateBookingRequest(request);

            const key =
                requireBookingIdempotencyKey(idempotencyKey);

            const headers = new HttpHeaders()
                .set('Idempotency-Key', key);

            return this.http.post<unknown>(
                this.endpoint,
                normalized,
                {
                    headers,
                    context: withAuthenticationContext('TENANT'),
                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    const body =
                        this.requireResponse(
                            response,
                            [200, 201]
                        );

                    const booking =
                        normalizeBooking(
                            body,
                            session.tenantId
                        );

                    const replayed: boolean =
                        response.status === 200;

                    if (
                        booking.customerId.toLowerCase()
                            !== normalized.customerId.toLowerCase()

                        || booking.professionalId.toLowerCase()
                            !== normalized.professionalId.toLowerCase()

                        || booking.serviceId.toLowerCase()
                            !== normalized.serviceId.toLowerCase()
                    ) {
                        throw new Error(
                            'Identidade inconsistente no agendamento criado.'
                        );
                    }

                    // Um replay retorna o estado atual do recurso.
                    // O agendamento pode ter sido reagendado,
                    // confirmado ou cancelado desde a criacao.

                    if (!replayed) {

                        if (
                            booking.status !== 'PENDING_CONFIRMATION'

                            || this.compareInstants(
                                booking.start,
                                normalized.start
                            ) !== 0
                        ) {
                            throw new Error(
                                'Estado inicial do agendamento inconsistente.'
                            );
                        }
                    }

                    return Object.freeze({

                        booking,

                        replayed
                    });
                })
            );
        });
    }

    // =============================================
    // GERENCIAMENTO
    // =============================================

    confirm(
        id: string
    ): Observable<Booking> {

        return this.execute(session =>

            this.performAction(
                session,
                id,
                'confirm',
                null,
                ['CONFIRMED']
            )
        );
    }

    cancel(
        id: string,
        request: CancelBookingRequest = {}
    ): Observable<Booking> {

        return this.execute(session => {

            const normalized =
                normalizeCancelBookingRequest(request);

            return this.performAction(
                session,
                id,
                'cancel',
                normalized,
                ['CANCELLED']
            );
        });
    }

    complete(
        id: string
    ): Observable<Booking> {

        return this.execute(session =>

            this.performAction(
                session,
                id,
                'complete',
                null,
                ['COMPLETED']
            )
        );
    }

    markNoShow(
        id: string
    ): Observable<Booking> {

        return this.execute(session =>

            this.performAction(
                session,
                id,
                'no-show',
                null,
                ['NO_SHOW']
            )
        );
    }

    reschedule(
        id: string,
        request: RescheduleBookingRequest
    ): Observable<Booking> {

        return this.execute(session => {

            const normalized =
                normalizeRescheduleBookingRequest(request);

            return this.performAction(
                session,
                id,
                'reschedule',
                normalized,
                [
                    'PENDING_CONFIRMATION',
                    'CONFIRMED'
                ]
            ).pipe(

                map(booking => {

                    if (
                        this.compareInstants(
                            booking.start,
                            normalized.start
                        ) !== 0

                        || booking.scheduleRevision < 1
                    ) {
                        throw new Error(
                            'Reagendamento inconsistente na resposta.'
                        );
                    }

                    return booking;
                })
            );
        });
    }

    // =============================================
    // EXECUCAO SEGURA
    // =============================================

    private execute<T>(
        operation: (
            session: BookingSessionSnapshot
        ) => Observable<T>
    ): Observable<T> {

        return defer(() => {

            const session =
                requireBookingSession(this.auth);

            return operation(session).pipe(

                map(result => {

                    assertBookingSession(
                        this.auth,
                        session
                    );

                    return result;
                }),

                catchError((error: unknown) => {

                    // Nao propagar dados de erro pertencentes
                    // a uma sessao administrativa substituida.

                    assertBookingSession(
                        this.auth,
                        session
                    );

                    return throwError(() => error);
                })
            );
        });
    }

    private performAction(
        session: BookingSessionSnapshot,
        id: string,
        action: BookingAction,
        body: unknown,
        allowedStatuses: readonly BookingStatus[]
    ): Observable<Booking> {

        const identifier =
            this.requireIdentifier(id);

        return this.http.patch<unknown>(
            `${this.endpoint}/${identifier}/${action}`,
            body,
            {
                context: withAuthenticationContext('TENANT'),
                observe: 'response'
            }
        ).pipe(

            map(response => {

                const booking =
                    normalizeBooking(
                        this.requireResponse(response, [200]),
                        session.tenantId,
                        identifier
                    );

                if (!allowedStatuses.includes(booking.status)) {

                    throw new Error(
                        'Status inconsistente após operação administrativa.'
                    );
                }

                return booking;
            })
        );
    }

    private requireIdentifier(
        value: unknown
    ): string {

        if (!isCatalogUuid(value)) {

            throw new Error(
                'Identificador de agendamento inválido.'
            );
        }

        return value.toLowerCase();
    }

    private requireResponse(
        response: HttpResponse<unknown>,
        allowedStatuses: readonly number[]
    ): unknown {

        if (!allowedStatuses.includes(response.status)) {

            throw new Error(
                'Código HTTP inesperado na resposta de agendamento.'
            );
        }

        return response.body;
    }

    // =============================================
    // VALIDACAO DOS FILTROS
    // =============================================

    private validateListFilters(
        bookings: readonly Booking[],
        query: BookingQueryRequest
    ): void {

        for (const booking of bookings) {
            if ((query.customerRecordNumber != null && booking.customerRecordNumber !== query.customerRecordNumber)
                || (query.professionalRecordNumber != null && booking.professionalRecordNumber !== query.professionalRecordNumber)) {
                throw new Error('Número de registro inconsistente na listagem.');
            }


            if (
                query.customerId != null

                && booking.customerId.toLowerCase()
                    !== query.customerId.toLowerCase()
            ) {
                throw new Error(
                    'Cliente inconsistente na listagem.'
                );
            }

            if (
                query.professionalId != null

                && booking.professionalId.toLowerCase()
                    !== query.professionalId.toLowerCase()
            ) {
                throw new Error(
                    'Profissional inconsistente na listagem.'
                );
            }

            if (
                query.status != null
                && booking.status !== query.status
            ) {
                throw new Error(
                    'Status inconsistente na listagem.'
                );
            }

            // O backend consulta agendamentos que
            // intersectam o intervalo solicitado:
            // end > from e start < to.

            if (
                query.from != null

                && this.compareInstants(
                    booking.end,
                    query.from
                ) <= 0
            ) {
                throw new Error(
                    'Agendamento fora do limite inicial.'
                );
            }

            if (
                query.to != null

                && this.compareInstants(
                    booking.start,
                    query.to
                ) >= 0
            ) {
                throw new Error(
                    'Agendamento fora do limite final.'
                );
            }
        }
    }

    private compareInstants(
        first: string,
        second: string
    ): number {

        const difference: number =
            Date.parse(first) - Date.parse(second);

        if (difference !== 0) {

            return difference;
        }

        // Preserva a comparacao das fracoes de segundo
        // inferiores a um milissegundo.

        const fraction = (value: string): number => {

            const digits: string =
                /\.(\d{1,9})/.exec(value)?.[1] ?? '';

            return Number(
                digits.padEnd(9, '0').slice(3)
            );
        };

        return fraction(first) - fraction(second);
    }
}
