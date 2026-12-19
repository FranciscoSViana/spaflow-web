import { freezeRecordIdentity } from '../../../../shared/utils/record-identity.util';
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
    withAuthenticationContext
} from '../../../../core/auth/context/authentication-context';

import {
    PlatformTenantSummary
} from '../models/platform-tenant-summary.model';

import {
    PlatformAuditEvent
} from '../models/platform-audit-event.model';

import {
    PlatformAuditQueryRequest
} from '../requests/platform-audit-query.request';

import {
    PlatformAuditPageResponse
} from '../responses/platform-audit-page.response';

import {
    isPlatformAuditPage,
    isPlatformAuditQuery,
    isPlatformTenantSummary
} from '../validators/platform-monitoring.validator';

@Injectable({
    providedIn: 'root'
})
export class PlatformMonitoringService {

    private readonly http =
        inject(HttpClient);

    private readonly baseUrl =
        `${environment.apiUrl}/platform`;

    summarizeTenants():
        Observable<PlatformTenantSummary> {

        return defer(() =>

            this.http.get<unknown>(
                `${this.baseUrl}/dashboard/tenants`,
                {
                    context:
                        withAuthenticationContext('PLATFORM'),

                    observe: 'response'
                }
            )

        ).pipe(

            map(response => {

                const body = response.body;

                if (
                    response.status !== 200

                    || !isPlatformTenantSummary(body)
                ) {

                    throw new Error(
                        'Invalid platform tenant summary response.'
                    );
                }

                return Object.freeze({

                    total: body.total,

                    trial: body.trial,

                    active: body.active,

                    suspended: body.suspended,

                    cancelled: body.cancelled
                });
            })
        );
    }

    findAuditEvents(
        request: PlatformAuditQueryRequest
    ): Observable<PlatformAuditPageResponse> {

        return defer(() => {

            if (!isPlatformAuditQuery(request)) {

                throw new Error(
                    'Invalid platform audit query.'
                );
            }

            const query = Object.freeze({

                from: request.from,

                to: request.to,

                source: request.source,

                tenantId:
                    request.tenantId?.toLowerCase(),

                actorUserId:
                    request.actorUserId?.toLowerCase(),

                action: request.action,

                page: request.page,

                size: request.size
            });

            let params = new HttpParams()

                .set('from', query.from)

                .set('to', query.to)

                .set('page', query.page)

                .set('size', query.size);

            if (query.source !== undefined) {

                params = params.set(
                    'source',
                    query.source
                );
            }

            if (query.tenantId !== undefined) {

                params = params.set(
                    'tenantId',
                    query.tenantId
                );
            }

            if (query.actorUserId !== undefined) {

                params = params.set(
                    'actorUserId',
                    query.actorUserId
                );
            }

            if (query.action !== undefined) {

                params = params.set(
                    'action',
                    query.action
                );
            }

            return this.http.get<unknown>(

                `${this.baseUrl}/audit/events`,

                {
                    context:
                        withAuthenticationContext('PLATFORM'),

                    params,

                    observe: 'response'
                }

            ).pipe(

                map(response => {

                    const body = response.body;

                    if (
                        response.status !== 200

                        || !isPlatformAuditPage(
                            body,
                            query
                        )
                    ) {

                        throw new Error(
                            'Invalid platform audit page response.'
                        );
                    }

                    return Object.freeze({

                        content: Object.freeze(
                            body.content.map(
                                event => this.freezeEvent(event)
                            )
                        ),

                        page: body.page,

                        size: body.size,

                        totalElements: body.totalElements,

                        totalPages: body.totalPages
                    });
                })
            );
        });
    }

    private freezeEvent(
        event: PlatformAuditEvent
    ): PlatformAuditEvent {

        return Object.freeze({

            id: event.id,
            ...(event.actorIdentity !== undefined ? { actorIdentity: freezeRecordIdentity(event.actorIdentity) } : {}),
            ...(event.targetIdentity !== undefined ? { targetIdentity: freezeRecordIdentity(event.targetIdentity) } : {}),
            ...(event.tenantIdentity !== undefined ? { tenantIdentity: freezeRecordIdentity(event.tenantIdentity) } : {}),

            source: event.source,

            actorUserId: event.actorUserId,

            targetUserId: event.targetUserId,

            tenantId: event.tenantId,

            action: event.action,

            outcome: event.outcome,

            createdAt: event.createdAt
        });
    }
}
