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
    OperationalDashboard
} from '../models/operational-dashboard.model';

import {
    OperationalDashboardQueryRequest
} from '../requests/operational-dashboard-query.request';

import {
    isOperationalDashboard,
    isOperationalDashboardQuery
} from '../validators/operational-dashboard.validator';

@Injectable({
    providedIn: 'root'
})
export class OperationalDashboardService {

    private readonly http = inject(HttpClient);

    private readonly endpoint =
        `${environment.apiUrl}/dashboard/operational`;

    summarize(
        request: OperationalDashboardQueryRequest
    ): Observable<OperationalDashboard> {

        return defer(() => {

            if (!isOperationalDashboardQuery(request)) {

                throw new Error(
                    'Invalid operational dashboard query.'
                );
            }

            const query = Object.freeze({

                from: request.from,

                to: request.to,

                professionalId:
                    request.professionalId?.toLowerCase(),

                serviceId:
                    request.serviceId?.toLowerCase()
            });

            let params = new HttpParams()

                .set('from', query.from)

                .set('to', query.to);

            if (query.professionalId !== undefined) {

                params = params.set(
                    'professionalId',
                    query.professionalId
                );
            }

            if (query.serviceId !== undefined) {

                params = params.set(
                    'serviceId',
                    query.serviceId
                );
            }

            return this.http.get<unknown>(

                this.endpoint,

                {
                    params,

                    context:
                        withAuthenticationContext('TENANT'),

                    observe: 'response'
                }

            ).pipe(

                map(response => {

                    const body = response.body;

                    if (
                        response.status !== 200
                        || !isOperationalDashboard(
                            body,
                            query
                        )
                    ) {

                        throw new Error(
                            'Invalid operational dashboard response.'
                        );
                    }

                    const bookings = body.bookings;

                    return Object.freeze({

                        from: body.from,

                        to: body.to,

                        timezone: body.timezone,

                        generatedAt: body.generatedAt,

                        professionalId: body.professionalId,

                        serviceId: body.serviceId,

                        bookings: Object.freeze({

                            total: bookings.total,

                            pendingConfirmation:
                                bookings.pendingConfirmation,

                            confirmed: bookings.confirmed,

                            completed: bookings.completed,

                            cancelled: bookings.cancelled,

                            noShow: bookings.noShow,

                            expired: bookings.expired,

                            upcoming: bookings.upcoming,

                            completionRate:
                                bookings.completionRate,

                            cancellationRate:
                                bookings.cancellationRate,

                            noShowRate:
                                bookings.noShowRate,

                            expirationRate:
                                bookings.expirationRate
                        })
                    });
                })
            );
        });
    }
}
