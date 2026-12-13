import {
    inject,
    Injectable
} from '@angular/core';

import {
    HttpClient,
    HttpParams
} from '@angular/common/http';

import {
    Observable,
    throwError
} from 'rxjs';

import {
    environment
} from '../../../../environments/environment';

import {
    withAuthenticationContext
} from '../../../core/auth/context/authentication-context';

import {
    CreatePlatformTenantRequest,
    PlatformTenant,
    PlatformTenantPage,
    PlatformTenantPageQuery
} from '../models/platform-tenant';

@Injectable({
    providedIn: 'root'
})
export class PlatformTenantService {

    private readonly http = inject(HttpClient);

    private readonly baseUrl =
        `${environment.apiUrl}/admin/tenants`;

    private readonly uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    list(
        query: PlatformTenantPageQuery = {
            page: 0,
            size: 10
        }
    ): Observable<PlatformTenantPage> {

        if (
            !query
            || !Number.isSafeInteger(query.page)
            || query.page < 0
            || !Number.isSafeInteger(query.size)
            || query.size < 1
        ) {

            return throwError(() =>
                new Error(
                    'Parâmetros de paginação inválidos.'
                )
            );
        }

        const params = new HttpParams()
            .set('page', query.page)
            .set('size', query.size);

        return this.http.get<PlatformTenantPage>(
            this.baseUrl,
            {
                params,
                context: withAuthenticationContext(
                    'PLATFORM'
                )
            }
        );
    }

    findById(
        tenantId: string
    ): Observable<PlatformTenant> {

        if (!this.isValidTenantId(tenantId)) {
            return this.invalidTenantId();
        }

        return this.http.get<PlatformTenant>(
            `${this.baseUrl}/${tenantId}`,
            {
                context: withAuthenticationContext(
                    'PLATFORM'
                )
            }
        );
    }

    create(
        request: CreatePlatformTenantRequest
    ): Observable<PlatformTenant> {

        if (
            !request
            || !this.isNonBlank(request.name)
            || !this.isNonBlank(request.slug)
            || !this.isNonBlank(request.timezone)
        ) {

            return throwError(() =>
                new Error(
                    'Dados do estabelecimento inválidos.'
                )
            );
        }

        const body: CreatePlatformTenantRequest = {
            name: request.name.trim(),
            slug: request.slug.trim(),
            timezone: request.timezone.trim()
        };

        if (
            body.name.length > 150
            || body.slug.length > 100
            || body.timezone.length > 60
        ) {

            return throwError(() =>
                new Error(
                    'Dados do estabelecimento excedem os limites permitidos.'
                )
            );
        }

        return this.http.post<PlatformTenant>(
            this.baseUrl,
            body,
            {
                context: withAuthenticationContext(
                    'PLATFORM'
                )
            }
        );
    }

    provisionAccess(
        tenantId: string
    ): Observable<void> {

        if (!this.isValidTenantId(tenantId)) {
            return this.invalidTenantId();
        }

        return this.http.post<void>(
            `${this.baseUrl}/${tenantId}/access/provision`,
            null,
            {
                context: withAuthenticationContext(
                    'PLATFORM'
                )
            }
        );
    }

    private isValidTenantId(
        value: unknown
    ): value is string {

        return typeof value === 'string'
            && this.uuidPattern.test(value);
    }

    private isNonBlank(
        value: unknown
    ): value is string {

        return typeof value === 'string'
            && value.trim().length > 0;
    }

    private invalidTenantId(): Observable<never> {

        return throwError(() =>
            new Error(
                'Identificador do estabelecimento inválido.'
            )
        );
    }
}
