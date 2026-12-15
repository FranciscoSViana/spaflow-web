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
    CatalogPage
} from '../models/catalog-page.model';

import {
    SpaService
} from '../models/spa-service.model';

import {
    isServiceStatus
} from '../models/service-status.model';

import {
    SpaServiceRequest
} from '../requests/spa-service.request';

import {
    SpaServiceQueryRequest
} from '../requests/spa-service-query.request';

import {
    ServiceStatusRequest
} from '../requests/service-status.request';

import {
    ServiceVisibilityRequest
} from '../requests/service-visibility.request';

import {
    isCatalogInteger,
    isCatalogPrice,
    isCatalogUuid,
    normalizeSpaService,
    normalizeSpaServicePage
} from '../validators/catalog-response.validator';

@Injectable({

    providedIn: 'root'
})
export class SpaServiceService {

    private readonly http = inject(HttpClient);

    private readonly endpoint =
        `${environment.apiUrl}/services`;

    list(
        request: SpaServiceQueryRequest
    ): Observable<CatalogPage<SpaService>> {

        return defer(() => {

            this.validateQuery(request);

            const query = Object.freeze({

                page: request.page,

                size: request.size,

                search: request.search?.trim(),

                categoryId:
                    request.categoryId?.toLowerCase(),

                status: request.status
            });

            let params = new HttpParams()

                .set('page', query.page)

                .set('size', query.size);

            if (query.search) {

                params = params.set(
                    'search',
                    query.search
                );
            }

            if (query.categoryId) {

                params = params.set(
                    'categoryId',
                    query.categoryId
                );
            }

            if (query.status) {

                params = params.set(
                    'status',
                    query.status
                );
            }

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

                    if (response.status !== 200) {

                        throw new Error(
                            'Unexpected spa service list status.'
                        );
                    }

                    const result =
                        normalizeSpaServicePage(

                            response.body,

                            query.page,

                            query.size
                        );

                    for (const service of result.content) {

                        if (
                            query.categoryId

                            && service.categoryId
                                .toLowerCase()
                            !== query.categoryId
                        ) {

                            throw new Error(
                                'Unexpected service category.'
                            );
                        }

                        if (
                            query.status

                            && service.status
                            !== query.status
                        ) {

                            throw new Error(
                                'Unexpected service status.'
                            );
                        }
                    }

                    return result;
                })
            );
        });
    }

    get(
        id: string
    ): Observable<SpaService> {

        return defer(() => {

            const identifier =
                this.requireIdentifier(id);

            return this.http.get<unknown>(

                `${this.endpoint}/${identifier}`,

                {

                    context:
                        withAuthenticationContext(
                            'TENANT'
                        ),

                    observe: 'response'
                }

            ).pipe(

                map(response =>

                    this.readResponse(

                        response,

                        200,

                        identifier
                    )
                )
            );
        });
    }

    create(
        request: SpaServiceRequest
    ): Observable<SpaService> {

        return defer(() => {

            const payload =
                this.normalizeRequest(request);

            return this.http.post<unknown>(

                this.endpoint,

                payload,

                {

                    context:
                        withAuthenticationContext(
                            'TENANT'
                        ),

                    observe: 'response'
                }

            ).pipe(

                map(response => {

                    const service = this.readResponse(
                        response,
                        201
                    );

                    this.requireCategory(
                        service,
                        payload.categoryId
                    );

                    return service;
                })
            );
        });
    }

    update(
        id: string,
        request: SpaServiceRequest
    ): Observable<SpaService> {

        return defer(() => {

            const identifier =
                this.requireIdentifier(id);

            const payload =
                this.normalizeRequest(request);

            return this.http.put<unknown>(

                `${this.endpoint}/${identifier}`,

                payload,

                {

                    context:
                        withAuthenticationContext(
                            'TENANT'
                        ),

                    observe: 'response'
                }

            ).pipe(

                map(response => {

                    const service = this.readResponse(

                        response,

                        200,

                        identifier
                    );

                    this.requireCategory(
                        service,
                        payload.categoryId
                    );

                    return service;
                })
            );
        });
    }

    changeStatus(
        id: string,
        request: ServiceStatusRequest
    ): Observable<SpaService> {

        return defer(() => {

            const identifier =
                this.requireIdentifier(id);

            if (
                !request
                || !isServiceStatus(request.status)
            ) {

                throw new Error(
                    'Invalid service status request.'
                );
            }

            const payload: ServiceStatusRequest =
                Object.freeze({

                    status: request.status
                });

            return this.http.patch<unknown>(

                `${this.endpoint}/${identifier}/status`,

                payload,

                {

                    context:
                        withAuthenticationContext(
                            'TENANT'
                        ),

                    observe: 'response'
                }

            ).pipe(

                map(response => {

                    const service = this.readResponse(

                        response,

                        200,

                        identifier
                    );

                    if (
                        service.status !== payload.status
                    ) {

                        throw new Error(
                            'Unexpected service status.'
                        );
                    }

                    return service;
                })
            );
        });
    }

    changeVisibility(
        id: string,
        request: ServiceVisibilityRequest
    ): Observable<SpaService> {

        return defer(() => {

            const identifier =
                this.requireIdentifier(id);

            if (
                !request

                || typeof request.publicVisible
                !== 'boolean'
            ) {

                throw new Error(
                    'Invalid service visibility request.'
                );
            }

            const payload: ServiceVisibilityRequest =
                Object.freeze({

                    publicVisible:
                        request.publicVisible
                });

            return this.http.patch<unknown>(

                `${this.endpoint}/${identifier}/visibility`,

                payload,

                {

                    context:
                        withAuthenticationContext(
                            'TENANT'
                        ),

                    observe: 'response'
                }

            ).pipe(

                map(response => {

                    const service = this.readResponse(

                        response,

                        200,

                        identifier
                    );

                    if (
                        service.publicVisible
                        !== payload.publicVisible
                    ) {

                        throw new Error(
                            'Unexpected service visibility.'
                        );
                    }

                    return service;
                })
            );
        });
    }

    private validateQuery(
        request: SpaServiceQueryRequest
    ): void {

        if (
            !request

            || !isCatalogInteger(request.page)

            || !isCatalogInteger(request.size, 1)

            || request.size > 100

            || (
                request.search !== undefined

                && typeof request.search !== 'string'
            )

            || (
                request.categoryId !== undefined

                && !isCatalogUuid(request.categoryId)
            )

            || (
                request.status !== undefined

                && !isServiceStatus(request.status)
            )
        ) {

            throw new Error(
                'Invalid spa service query.'
            );
        }
    }

    private normalizeRequest(
        request: SpaServiceRequest
    ): SpaServiceRequest {

        if (
            !request

            || !isCatalogUuid(request.categoryId)

            || typeof request.name !== 'string'

            || (
                request.description !== null

                && typeof request.description
                !== 'string'
            )

            || !isCatalogInteger(
                request.durationMinutes,
                1
            )

            || !isCatalogInteger(
                request.bufferBeforeMinutes
            )

            || !isCatalogInteger(
                request.bufferAfterMinutes
            )

            || !isCatalogPrice(request.price)
        ) {

            throw new Error(
                'Invalid spa service request.'
            );
        }

        const name = request.name.trim();

        if (
            name.length === 0
            || name.length > 150
        ) {

            throw new Error(
                'Invalid spa service name.'
            );
        }

        return Object.freeze({

            categoryId:
                request.categoryId.toLowerCase(),

            name,

            description:
                request.description?.trim() || null,

            durationMinutes:
                request.durationMinutes,

            bufferBeforeMinutes:
                request.bufferBeforeMinutes,

            bufferAfterMinutes:
                request.bufferAfterMinutes,

            price: request.price
        });
    }

    private requireIdentifier(
        id: string
    ): string {

        if (!isCatalogUuid(id)) {

            throw new Error(
                'Invalid spa service identifier.'
            );
        }

        return id.toLowerCase();
    }

    private requireCategory(
        service: SpaService,
        categoryId: string
    ): void {

        if (
            service.categoryId.toLowerCase()
            !== categoryId.toLowerCase()
        ) {

            throw new Error(
                'Unexpected spa service category.'
            );
        }
    }

    private readResponse(
        response: HttpResponse<unknown>,
        expectedStatus: number,
        expectedId?: string
    ): SpaService {

        if (response.status !== expectedStatus) {

            throw new Error(
                'Unexpected spa service response status.'
            );
        }

        const service = normalizeSpaService(
            response.body
        );

        if (
            expectedId

            && service.id.toLowerCase()
            !== expectedId.toLowerCase()
        ) {

            throw new Error(
                'Unexpected spa service identifier.'
            );
        }

        return service;
    }
}
