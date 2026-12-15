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
    withAuthenticationContext
} from '../../../../core/auth/context/authentication-context';

import {
    Professional
} from '../models/professional.model';

import {
    ProfessionalPage
} from '../models/professional-page.model';

import {
    ProfessionalServiceAssociation
} from '../models/professional-service.model';

import {
    isProfessionalStatus
} from '../models/professional-status.model';

import {
    ProfessionalRequest
} from '../requests/professional.request';

import {
    ProfessionalQueryRequest
} from '../requests/professional-query.request';

import {
    ProfessionalStatusRequest
} from '../requests/professional-status.request';

import {
    ProfessionalVisibilityRequest
} from '../requests/professional-visibility.request';

import {
    ProfessionalServiceRequest
} from '../requests/professional-service.request';

import {
    normalizeProfessional,
    normalizeProfessionalPage,
    normalizeProfessionalService,
    normalizeProfessionalServices
} from '../validators/professional-response.validator';

import {
    isCatalogUuid,
    isCatalogInteger,
    isCatalogPrice
} from '../../catalog/validators/catalog-response.validator';

@Injectable({
    providedIn: 'root'
})
export class ProfessionalService {

    private readonly http =
        inject(HttpClient);

    private readonly endpoint =
        `${environment.apiUrl}/professionals`;

    list(

        query: ProfessionalQueryRequest

    ): Observable<ProfessionalPage> {

        return defer(() => {

            if (
                !isCatalogInteger(query.page)

                || !isCatalogInteger(query.size, 1)

                || query.size > 100
            ) {

                throw new Error(
                    'Paginação de profissionais inválida.'
                );
            }

            const page = query.page;

            const size = query.size;

            const params = new HttpParams()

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

                    this.requireStatus(
                        response,
                        200
                    );

                    return normalizeProfessionalPage(

                        response.body,

                        page,

                        size
                    );
                })
            );
        });
    }

    get(

        id: string

    ): Observable<Professional> {

        return defer(() => {

            const professionalId =
                this.requireId(id);

            return this.http.get<unknown>(

                `${this.endpoint}/${professionalId}`,

                this.responseOptions()

            ).pipe(

                map(response =>
                    this.readProfessional(
                        response,
                        200,
                        professionalId
                    )
                )
            );
        });
    }

    create(

        request: ProfessionalRequest

    ): Observable<Professional> {

        return defer(() => {

            const payload =
                this.normalizeRequest(request);

            return this.http.post<unknown>(

                this.endpoint,

                payload,

                this.responseOptions()

            ).pipe(

                map(response =>
                    this.readProfessional(
                        response,
                        201
                    )
                )
            );
        });
    }

    update(

        id: string,

        request: ProfessionalRequest

    ): Observable<Professional> {

        return defer(() => {

            const professionalId =
                this.requireId(id);

            const payload =
                this.normalizeRequest(request);

            return this.http.put<unknown>(

                `${this.endpoint}/${professionalId}`,

                payload,

                this.responseOptions()

            ).pipe(

                map(response =>
                    this.readProfessional(
                        response,
                        200,
                        professionalId
                    )
                )
            );
        });
    }

    changeStatus(

        id: string,

        request: ProfessionalStatusRequest

    ): Observable<Professional> {

        return defer(() => {

            const professionalId =
                this.requireId(id);

            if (!isProfessionalStatus(request.status)) {

                throw new Error(
                    'Status de profissional inválido.'
                );
            }

            const status = request.status;

            const payload =
                Object.freeze({ status });

            return this.http.patch<unknown>(

                `${this.endpoint}/${professionalId}/status`,

                payload,

                this.responseOptions()

            ).pipe(

                map(response => {

                    const professional =
                        this.readProfessional(
                            response,
                            200,
                            professionalId
                        );

                    if (professional.status !== status) {

                        throw new Error(
                            'Status retornado incompatível.'
                        );
                    }

                    return professional;
                })
            );
        });
    }

    changeVisibility(

        id: string,

        request: ProfessionalVisibilityRequest

    ): Observable<Professional> {

        return defer(() => {

            const professionalId =
                this.requireId(id);

            if (
                typeof request.publicVisible
                !== 'boolean'
            ) {

                throw new Error(
                    'Visibilidade pública inválida.'
                );
            }

            const publicVisible =
                request.publicVisible;

            const payload =
                Object.freeze({ publicVisible });

            return this.http.patch<unknown>(

                `${this.endpoint}/${professionalId}/visibility`,

                payload,

                this.responseOptions()

            ).pipe(

                map(response => {

                    const professional =
                        this.readProfessional(
                            response,
                            200,
                            professionalId
                        );

                    if (
                        professional.publicVisible
                        !== publicVisible
                    ) {

                        throw new Error(
                            'Visibilidade retornada incompatível.'
                        );
                    }

                    return professional;
                })
            );
        });
    }

    listServices(

        id: string

    ): Observable<
        readonly ProfessionalServiceAssociation[]
    > {

        return defer(() => {

            const professionalId =
                this.requireId(id);

            return this.http.get<unknown>(

                `${this.endpoint}/${professionalId}/services`,

                this.responseOptions()

            ).pipe(

                map(response => {

                    this.requireStatus(
                        response,
                        200
                    );

                    return normalizeProfessionalServices(

                        response.body,

                        professionalId
                    );
                })
            );
        });
    }

    assignService(

        id: string,

        request: ProfessionalServiceRequest

    ): Observable<ProfessionalServiceAssociation> {

        return defer(() => {

            const professionalId =
                this.requireId(id);

            const payload =
                this.normalizeServiceRequest(
                    request
                );

            return this.http.post<unknown>(

                `${this.endpoint}/${professionalId}/services`,

                payload,

                this.responseOptions()

            ).pipe(

                map(response => {

                    this.requireStatus(
                        response,
                        201
                    );

                    const association =
                        normalizeProfessionalService(

                            response.body,

                            professionalId,

                            payload.serviceId
                        );

                    if (
                        association.customPrice
                        !== payload.customPrice

                        || association.customDurationMinutes
                        !== payload.customDurationMinutes
                    ) {

                        throw new Error(
                            'Personalização retornada incompatível.'
                        );
                    }

                    return association;
                })
            );
        });
    }

    removeService(

        id: string,

        serviceId: string

    ): Observable<void> {

        return defer(() => {

            const professionalId =
                this.requireId(id);

            const validatedServiceId =
                this.requireId(serviceId);

            return this.http.delete<unknown>(

                `${this.endpoint}/${professionalId}`
                + `/services/${validatedServiceId}`,

                this.responseOptions()

            ).pipe(

                map(response => {

                    this.requireStatus(
                        response,
                        204
                    );

                    if (response.body !== null) {

                        throw new Error(
                            'Resposta de remoção inválida.'
                        );
                    }
                })
            );
        });
    }

    private responseOptions(): {

        readonly context:
            ReturnType<typeof withAuthenticationContext>;

        readonly observe: 'response';

    } {

        return {

            context:
                withAuthenticationContext('TENANT'),

            observe: 'response'
        };
    }

    private requireId(

        value: unknown

    ): string {

        if (!isCatalogUuid(value)) {

            throw new Error(
                'Identificador inválido.'
            );
        }

        return value.toLowerCase();
    }

    private requireStatus(

        response: HttpResponse<unknown>,

        expectedStatus: number

    ): void {

        if (response.status !== expectedStatus) {

            throw new Error(
                'Status HTTP inesperado.'
            );
        }
    }

    private readProfessional(

        response: HttpResponse<unknown>,

        expectedStatus: number,

        expectedId?: string

    ): Professional {

        this.requireStatus(
            response,
            expectedStatus
        );

        const professional =
            normalizeProfessional(
                response.body
            );

        if (
            expectedId !== undefined

            && professional.id.toLowerCase()
            !== expectedId.toLowerCase()
        ) {

            throw new Error(
                'Identificador retornado incompatível.'
            );
        }

        return professional;
    }

    private normalizeRequest(

        request: ProfessionalRequest

    ): ProfessionalRequest {

        if (
            request === null

            || typeof request !== 'object'

            || typeof request.fullName !== 'string'
        ) {

            throw new Error(
                'Dados do profissional inválidos.'
            );
        }

        const fullName =
            request.fullName.trim();

        if (
            fullName.length === 0

            || fullName.length > 150
        ) {

            throw new Error(
                'Nome do profissional inválido.'
            );
        }

        const email =
            this.normalizeOptionalString(
                request.email,
                254
            );

        if (
            email !== null

            && !/^[^\s@]+@[^\s@]+$/.test(email)
        ) {

            throw new Error(
                'E-mail do profissional inválido.'
            );
        }

        return Object.freeze({

            fullName,

            email,

            phone:
                this.normalizeOptionalString(
                    request.phone,
                    30
                ),

            biography:
                this.normalizeOptionalString(
                    request.biography
                )
        });
    }

    private normalizeOptionalString(

        value: unknown,

        maximum?: number

    ): string | null {

        if (value === null) {
            return null;
        }

        if (typeof value !== 'string') {

            throw new Error(
                'Campo textual inválido.'
            );
        }

        const normalized =
            value.trim();

        if (
            maximum !== undefined

            && normalized.length > maximum
        ) {

            throw new Error(
                'Campo textual excede o limite permitido.'
            );
        }

        return normalized.length === 0

            ? null

            : normalized;
    }

    private normalizeServiceRequest(

        request: ProfessionalServiceRequest

    ): ProfessionalServiceRequest {

        const serviceId =
            this.requireId(
                request.serviceId
            );

        if (
            request.customPrice !== null

            && !isCatalogPrice(
                request.customPrice
            )
        ) {

            throw new Error(
                'Preço personalizado inválido.'
            );
        }

        if (
            request.customDurationMinutes !== null

            && !isCatalogInteger(
                request.customDurationMinutes,
                1
            )
        ) {

            throw new Error(
                'Duração personalizada inválida.'
            );
        }

        return Object.freeze({

            serviceId,

            customPrice:
                request.customPrice,

            customDurationMinutes:
                request.customDurationMinutes
        });
    }
}
