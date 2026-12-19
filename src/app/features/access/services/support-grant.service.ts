import { freezeRecordIdentity } from '../../../shared/utils/record-identity.util';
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
} from '../../../../environments/environment';

import {
    withAuthenticationContext
} from '../../../core/auth/context/authentication-context';

import {
    PlatformAccessContext
} from '../models/access-context.model';

import {
    SupportGrant
} from '../models/support-grant.model';

import {
    CreateSupportGrantRequest,
    SupportGrantQueryRequest
} from '../requests/support-grant.request';

import {
    SupportGrantPageResponse,
    SupportGrantPermissionCatalogResponse
} from '../responses/support-grant.response';

import {
    isAccessUuid,
    isPlatformAccessContext
} from '../validators/access-request.validator';

import {
    isCreatedSupportGrantResponse,
    isSupportGrant,
    isSupportGrantQueryRequest,
    isSupportGrantPageResponse,
    normalizeCreateSupportGrantRequest
} from '../validators/support-grant.validator';

import {
    normalizeSupportGrantPermissionCatalog
} from '../validators/support-grant-permission.validator';

@Injectable({
    providedIn: 'root'
})
export class SupportGrantService {

    private readonly http = inject(HttpClient);

    private readonly baseUrl =
        `${environment.apiUrl}/access/platform/support-grants`;

    findAllowedPermissions(
        context: PlatformAccessContext
    ): Observable<SupportGrantPermissionCatalogResponse> {

        return defer(() => {

            this.requireContext(context);

            return this.http.get<unknown>(
                `${this.baseUrl}/permissions`,
                {
                    context:
                        withAuthenticationContext(
                            'PLATFORM'
                        ),

                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    if (response.status !== 200) {

                        throw new TypeError(
                            'Resposta inesperada do catálogo de permissões de suporte.'
                        );
                    }

                    return normalizeSupportGrantPermissionCatalog(
                        response.body
                    );
                })
            );
        });
    }

    findAll(
        context: PlatformAccessContext,
        request: SupportGrantQueryRequest
    ): Observable<SupportGrantPageResponse> {

        return defer(() => {

            this.requireContext(context);

            if (!isSupportGrantQueryRequest(request)) {

                throw new TypeError(
                    'Filtros de suporte inválidos.'
                );
            }

            const query = Object.freeze({
                ...request
            });

            let params = new HttpParams()

                .set('page', query.page)

                .set('size', query.size);

            if (query.userId) {

                params = params.set(
                    'userId',
                    query.userId.toLowerCase()
                );
            }

            if (query.tenantId) {

                params = params.set(
                    'tenantId',
                    query.tenantId.toLowerCase()
                );
            }

            if (query.status) {

                params = params.set(
                    'status',
                    query.status
                );
            }

            return this.http.get<unknown>(
                this.baseUrl,
                {
                    params,

                    context:
                        withAuthenticationContext(
                            'PLATFORM'
                        ),

                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    if (
                        response.status !== 200

                        || !isSupportGrantPageResponse(
                            response.body,
                            query
                        )
                    ) {

                        throw new TypeError(
                            'Resposta inválida da consulta de suporte.'
                        );
                    }

                    return Object.freeze({

                        ...response.body,

                        content: Object.freeze(

                            response.body.content.map(

                                grant => this.freezeGrant(grant)
                            )
                        )
                    });
                })
            );
        });
    }

    findById(
        context: PlatformAccessContext,
        grantId: string
    ): Observable<SupportGrant> {

        return defer(() => {

            this.requireContext(context);

            const id = this.normalizeId(grantId);

            return this.http.get<unknown>(
                `${this.baseUrl}/${id}`,
                {
                    context:
                        withAuthenticationContext(
                            'PLATFORM'
                        ),

                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    if (
                        response.status !== 200

                        || !isSupportGrant(response.body)

                        || response.body.id.toLowerCase()
                        !== id
                    ) {

                        throw new TypeError(
                            'Resposta inválida da concessão.'
                        );
                    }

                    return this.freezeGrant(
                        response.body
                    );
                })
            );
        });
    }

    create(
        context: PlatformAccessContext,
        request: CreateSupportGrantRequest
    ): Observable<SupportGrant> {

        return defer(() => {

            this.requireContext(context);

            const payload =
                normalizeCreateSupportGrantRequest(
                    request
                );

            return this.http.post<unknown>(
                this.baseUrl,
                payload,
                {
                    context:
                        withAuthenticationContext(
                            'PLATFORM'
                        ),

                    observe: 'response'
                }
            ).pipe(

                map(response => {

                    if (
                        response.status !== 201

                        || !isCreatedSupportGrantResponse(
                            response.body,
                            payload
                        )
                    ) {

                        throw new TypeError(
                            'Resposta inválida da criação da concessão.'
                        );
                    }

                    return this.freezeGrant(
                        response.body
                    );
                })
            );
        });
    }

    revoke(
        context: PlatformAccessContext,
        grantId: string
    ): Observable<void> {

        return defer(() => {

            this.requireContext(context);

            const id = this.normalizeId(grantId);

            return this.http.patch<unknown>(
                `${this.baseUrl}/${id}/revoke`,
                null,
                {
                    context:
                        withAuthenticationContext(
                            'PLATFORM'
                        ),

                    observe: 'response'
                }
            ).pipe(

                map((response): void => {

                    if (
                        response.status !== 204

                        || response.body !== null
                    ) {

                        throw new TypeError(
                            'Resposta inválida da revogação.'
                        );
                    }
                })
            );
        });
    }

    private requireContext(
        context: PlatformAccessContext
    ): void {

        if (!isPlatformAccessContext(context)) {

            throw new TypeError(
                'Contexto global inválido.'
            );
        }
    }

    private normalizeId(
        id: string
    ): string {

        if (!isAccessUuid(id)) {

            throw new TypeError(
                'Identificador da concessão inválido.'
            );
        }

        return id.toLowerCase();
    }

    private freezeGrant(
        grant: SupportGrant
    ): SupportGrant {

        return Object.freeze({

            id: grant.id,
            ...(grant.recordNumber !== undefined ? { recordNumber: grant.recordNumber } : {}),
            ...(grant.userIdentity !== undefined ? { userIdentity: freezeRecordIdentity(grant.userIdentity) } : {}),
            ...(grant.tenantIdentity !== undefined ? { tenantIdentity: freezeRecordIdentity(grant.tenantIdentity) } : {}),
            ...(grant.grantedByIdentity !== undefined ? { grantedByIdentity: freezeRecordIdentity(grant.grantedByIdentity) } : {}),

            userId: grant.userId,

            tenantId: grant.tenantId,

            grantedBy: grant.grantedBy,

            reason: grant.reason,

            expiresAt: grant.expiresAt,

            revokedAt: grant.revokedAt,

            createdAt: grant.createdAt,

            status: grant.status,

            permissionCodes: Object.freeze(
                [...grant.permissionCodes]
            )
        });
    }
}
