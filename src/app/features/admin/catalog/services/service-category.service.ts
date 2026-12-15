import {
    Injectable,
    inject
} from '@angular/core';

import {
    HttpClient,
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
    ServiceCategory
} from '../models/service-category.model';

import {
    ServiceCategoryRequest
} from '../requests/service-category.request';

import {
    ServiceCategoryStatusRequest
} from '../requests/service-category-status.request';

import {
    isCatalogUuid,
    normalizeCategoryList,
    normalizeServiceCategory
} from '../validators/catalog-response.validator';

@Injectable({
    providedIn: 'root'
})
export class ServiceCategoryService {

    private readonly http = inject(HttpClient);

    private readonly endpoint =
        `${environment.apiUrl}/service-categories`;

    list(): Observable<readonly ServiceCategory[]> {

        return defer(() =>

            this.http.get<unknown>(
                this.endpoint,
                {
                    context:
                        withAuthenticationContext('TENANT'),

                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    if (response.status !== 200) {

                        throw new Error(
                            'Unexpected category list status.'
                        );
                    }

                    return normalizeCategoryList(
                        response.body
                    );
                })
            )
        );
    }

    get(id: string): Observable<ServiceCategory> {

        return defer(() => {

            const identifier =
                this.requireIdentifier(id);

            return this.http.get<unknown>(
                `${this.endpoint}/${identifier}`,
                {
                    context:
                        withAuthenticationContext('TENANT'),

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
        request: ServiceCategoryRequest
    ): Observable<ServiceCategory> {

        return defer(() => {

            const payload =
                this.normalizeRequest(request);

            return this.http.post<unknown>(
                this.endpoint,
                payload,
                {
                    context:
                        withAuthenticationContext('TENANT'),

                    observe: 'response'
                }
            ).pipe(

                map(response =>

                    this.readResponse(response, 201)
                )
            );
        });
    }

    update(
        id: string,
        request: ServiceCategoryRequest
    ): Observable<ServiceCategory> {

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
                        withAuthenticationContext('TENANT'),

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

    changeStatus(
        id: string,
        request: ServiceCategoryStatusRequest
    ): Observable<ServiceCategory> {

        return defer(() => {

            const identifier =
                this.requireIdentifier(id);

            if (
                !request
                || typeof request.active !== 'boolean'
            ) {

                throw new Error(
                    'Invalid service category status request.'
                );
            }

            const payload: ServiceCategoryStatusRequest =
                Object.freeze({
                    active: request.active
                });

            return this.http.patch<unknown>(
                `${this.endpoint}/${identifier}/status`,
                payload,
                {
                    context:
                        withAuthenticationContext('TENANT'),

                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    const category = this.readResponse(
                        response,
                        200,
                        identifier
                    );

                    if (category.active !== payload.active) {

                        throw new Error(
                            'Unexpected service category status.'
                        );
                    }

                    return category;
                })
            );
        });
    }

    private requireIdentifier(id: string): string {

        if (!isCatalogUuid(id)) {

            throw new Error(
                'Invalid service category identifier.'
            );
        }

        return id.toLowerCase();
    }

    private normalizeRequest(
        request: ServiceCategoryRequest
    ): ServiceCategoryRequest {

        if (
            !request
            || typeof request.name !== 'string'
            || (
                request.description !== null
                && typeof request.description !== 'string'
            )
        ) {

            throw new Error(
                'Invalid service category request.'
            );
        }

        const name = request.name
            .trim()
            .replace(/\s+/g, ' ');

        const description =
            request.description?.trim() || null;

        if (
            name.length === 0
            || name.length > 100
            || (
                description !== null
                && description.length > 500
            )
        ) {

            throw new Error(
                'Invalid service category request.'
            );
        }

        return Object.freeze({
            name,
            description
        });
    }

    private readResponse(
        response: HttpResponse<unknown>,
        expectedStatus: number,
        expectedId?: string
    ): ServiceCategory {

        if (response.status !== expectedStatus) {

            throw new Error(
                'Unexpected service category response status.'
            );
        }

        const category = normalizeServiceCategory(
            response.body
        );

        if (
            expectedId
            && category.id.toLowerCase()
            !== expectedId.toLowerCase()
        ) {

            throw new Error(
                'Unexpected service category identifier.'
            );
        }

        return category;
    }
}
