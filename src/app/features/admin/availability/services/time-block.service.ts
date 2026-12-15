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
    TimeBlock
} from '../models/time-block.model';

import {
    AVAILABILITY_POLICY
} from '../models/availability-policy.model';

import {
    TimeBlockRequest
} from '../requests/time-block.request';

import {
    UpdateTimeBlockRequest
} from '../requests/update-time-block.request';

import {
    TimeBlockQueryRequest
} from '../requests/time-block-query.request';

import {
    isAvailabilityInstant
} from '../utils/availability-date.util';

import {
    AvailabilitySessionSnapshot,
    requireAvailabilitySession,
    assertAvailabilitySession
} from '../utils/availability-session.util';

import {
    normalizeTimeBlock,
    normalizeTimeBlockList
} from '../validators/availability-response.validator';

@Injectable({
    providedIn: 'root'
})
export class TimeBlockService {

    private readonly http = inject(HttpClient);

    private readonly auth = inject(AuthService);

    private readonly endpoint =
        `${environment.apiUrl}/availability/blocks`;

    list(
        query: TimeBlockQueryRequest
    ): Observable<readonly TimeBlock[]> {

        return defer(() => {

            const session =
                requireAvailabilitySession(this.auth);

            const professionalId =
                this.requireProfessional(query.professionalId);

            const from = query.from;

            const to = query.to;

            this.validateRange(from, to);

            let params = new HttpParams()
                .set('from', from)
                .set('to', to);

            if (professionalId !== null) {

                params = params.set(
                    'professionalId',
                    professionalId
                );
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

                    return normalizeTimeBlockList(
                        response.body,
                        session.tenantId,
                        professionalId
                    );
                })
            );
        });
    }

    get(id: string): Observable<TimeBlock> {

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

                    this.readBlock(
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
        request: TimeBlockRequest
    ): Observable<TimeBlock> {

        return defer(() => {

            const session =
                requireAvailabilitySession(this.auth);

            const payload: TimeBlockRequest =
                Object.freeze({

                    professionalId:
                        this.requireProfessional(
                            request.professionalId
                        ),

                    ...this.normalizeRequest(request)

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

                    const block = this.readBlock(
                        response,
                        201,
                        session
                    );

                    if (
                        (block.professionalId?.toLowerCase() ?? null)
                        !== payload.professionalId
                    ) {
                        throw new Error(
                            'Profissional do bloqueio inconsistente.'
                        );
                    }

                    this.assertBlock(block, payload);

                    return block;
                })
            );
        });
    }

    update(
        id: string,
        request: UpdateTimeBlockRequest
    ): Observable<TimeBlock> {

        return defer(() => {

            const session =
                requireAvailabilitySession(this.auth);

            const identifier =
                this.requireIdentifier(id);

            const payload =
                this.normalizeRequest(request);

            return this.http.put<unknown>(
                `${this.endpoint}/${identifier}`,
                payload,
                {
                    context: withAuthenticationContext('TENANT'),
                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    const block = this.readBlock(
                        response,
                        200,
                        session,
                        identifier
                    );

                    this.assertBlock(block, payload);

                    return block;
                })
            );
        });
    }

    cancel(id: string): Observable<void> {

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
                            'Resposta de cancelamento inválida.'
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
                'Identificador de bloqueio inválido.'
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

    private validateRange(
        start: unknown,
        end: unknown
    ): void {

        if (
            !isAvailabilityInstant(start)
            || !isAvailabilityInstant(end)
            || Date.parse(start) >= Date.parse(end)
        ) {
            throw new Error(
                'Período de bloqueio inválido.'
            );
        }
    }

    private normalizeRequest(
        request: UpdateTimeBlockRequest
    ): UpdateTimeBlockRequest {

        if (!request) {
            throw new Error(
                'Solicitação de bloqueio inválida.'
            );
        }

        this.validateRange(
            request.start,
            request.end
        );

        if (
            request.reason !== null
            && typeof request.reason !== 'string'
        ) {
            throw new Error(
                'Motivo do bloqueio inválido.'
            );
        }

        const reason =
            request.reason?.trim() || null;

        if (
            reason !== null
            && reason.length >
            AVAILABILITY_POLICY.MAX_BLOCK_REASON_LENGTH
        ) {
            throw new Error(
                'O motivo excede o tamanho permitido.'
            );
        }

        return Object.freeze({

            start: request.start,

            end: request.end,

            reason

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

    private readBlock(
        response: HttpResponse<unknown>,
        expectedStatus: number,
        session: AvailabilitySessionSnapshot,
        expectedId?: string
    ): TimeBlock {

        this.validateResponse(
            response,
            expectedStatus,
            session
        );

        return normalizeTimeBlock(
            response.body,
            session.tenantId,
            expectedId
        );
    }

    private assertBlock(
        block: TimeBlock,
        request: UpdateTimeBlockRequest
    ): void {

        if (
            Date.parse(block.start)
            !== Date.parse(request.start)
            || Date.parse(block.end)
            !== Date.parse(request.end)
            || block.reason !== request.reason
            || block.cancelledAt !== null
            || block.cancelledBy !== null
        ) {
            throw new Error(
                'Bloqueio retornado incompatível com a solicitação.'
            );
        }
    }
}
