import { Injectable, inject } from '@angular/core';

import {
    HttpClient,
    HttpContext,
    HttpParams
} from '@angular/common/http';

import {
    Observable,
    map,
    throwError
} from 'rxjs';

import {
    environment
} from '../../../../environments/environment';

import {
    withAuthenticationContext
} from '../../../core/auth/context/authentication-context';

import {
    PlatformAccessContext,
    TenantAccessContext
} from '../models/access-context.model';

import {
    AccessRole
} from '../models/access-role.model';

import {
    AccessPermission
} from '../models/access-permission.model';

import {
    AccessPaginationRequest,
    DEFAULT_ACCESS_PAGINATION
} from '../requests/access-pagination.request';

import {
    AccessRolePermissionsResponse,
    AccessUserPageResponse,
    AccessUserPermissionsResponse,
    AccessUserRolesResponse
} from '../responses/access-query.response';

import {
    isAccessPaginationRequest,
    isAccessUuid,
    isPlatformAccessContext,
    isTenantAccessContext
} from '../validators/access-request.validator';

import {
    isAccessPermissionList,
    isAccessRoleList,
    isAccessRolePermissionsResponse,
    isAccessUserPageResponse,
    isAccessUserPermissionsResponse,
    isAccessUserRolesResponse
} from '../validators/access-response.validator';

@Injectable({
    providedIn: 'root'
})
export class AccessQueryService {

    private readonly http = inject(HttpClient);

    private readonly baseUrl =
        `${environment.apiUrl}/access`;

    // =====================================================
    // CONSULTAS GLOBAIS
    // =====================================================

    findPlatformUsers(
        context: PlatformAccessContext,
        pagination: AccessPaginationRequest =
            DEFAULT_ACCESS_PAGINATION
    ): Observable<AccessUserPageResponse> {

        if (!isPlatformAccessContext(context)) {

            return this.invalidRequest(
                'Contexto global inválido.'
            );
        }

        if (!isAccessPaginationRequest(pagination)) {

            return this.invalidRequest(
                'Parâmetros de paginação inválidos.'
            );
        }

        const { page, size } = pagination;

        return this.getValidated(
            `${this.baseUrl}/platform/users`,
            withAuthenticationContext('PLATFORM'),
            (
                value: unknown
            ): value is AccessUserPageResponse =>
                isAccessUserPageResponse(
                    value,
                    page,
                    size
                ),
            this.paginationParams(page, size)
        );
    }

    findPlatformRoles(
        context: PlatformAccessContext
    ): Observable<readonly AccessRole[]> {

        if (!isPlatformAccessContext(context)) {

            return this.invalidRequest(
                'Contexto global inválido.'
            );
        }

        return this.getValidated(
            `${this.baseUrl}/platform/roles`,
            withAuthenticationContext('PLATFORM'),
            (
                value: unknown
            ): value is readonly AccessRole[] =>
                isAccessRoleList(value, null)
        );
    }

    findPlatformPermissions(
        context: PlatformAccessContext
    ): Observable<readonly AccessPermission[]> {

        if (!isPlatformAccessContext(context)) {

            return this.invalidRequest(
                'Contexto global inválido.'
            );
        }

        return this.getValidated(
            `${this.baseUrl}/platform/permissions`,
            withAuthenticationContext('PLATFORM'),
            (
                value: unknown
            ): value is readonly AccessPermission[] =>
                isAccessPermissionList(
                    value,
                    'PLATFORM'
                )
        );
    }

    findPlatformRolePermissions(
        context: PlatformAccessContext,
        roleId: string
    ): Observable<AccessRolePermissionsResponse> {

        if (!isPlatformAccessContext(context)) {

            return this.invalidRequest(
                'Contexto global inválido.'
            );
        }

        if (!isAccessUuid(roleId)) {

            return this.invalidRequest(
                'Identificador do papel inválido.'
            );
        }

        const normalizedRoleId =
            roleId.toLowerCase();

        return this.getValidated(
            `${this.baseUrl}/platform/roles/${normalizedRoleId}/permissions`,
            withAuthenticationContext('PLATFORM'),
            (
                value: unknown
            ): value is AccessRolePermissionsResponse =>
                isAccessRolePermissionsResponse(
                    value,
                    null,
                    normalizedRoleId
                )
        );
    }

    // =====================================================
    // CONSULTAS DOS ESTABELECIMENTOS
    // =====================================================

    findTenantUsers(
        context: TenantAccessContext,
        pagination: AccessPaginationRequest =
            DEFAULT_ACCESS_PAGINATION
    ): Observable<AccessUserPageResponse> {

        if (!isTenantAccessContext(context)) {

            return this.invalidRequest(
                'Contexto do estabelecimento inválido.'
            );
        }

        if (!isAccessPaginationRequest(pagination)) {

            return this.invalidRequest(
                'Parâmetros de paginação inválidos.'
            );
        }

        const tenantId =
            context.tenantId.toLowerCase();

        const { page, size } = pagination;

        return this.getValidated(
            `${this.tenantUrl(tenantId)}/users`,
            withAuthenticationContext(
                context.authenticationContext
            ),
            (
                value: unknown
            ): value is AccessUserPageResponse =>
                isAccessUserPageResponse(
                    value,
                    page,
                    size
                ),
            this.paginationParams(page, size)
        );
    }

    findTenantRoles(
        context: TenantAccessContext
    ): Observable<readonly AccessRole[]> {

        if (!isTenantAccessContext(context)) {

            return this.invalidRequest(
                'Contexto do estabelecimento inválido.'
            );
        }

        const tenantId =
            context.tenantId.toLowerCase();

        return this.getValidated(
            `${this.tenantUrl(tenantId)}/roles`,
            withAuthenticationContext(
                context.authenticationContext
            ),
            (
                value: unknown
            ): value is readonly AccessRole[] =>
                isAccessRoleList(
                    value,
                    tenantId
                )
        );
    }

    findTenantPermissions(
        context: TenantAccessContext
    ): Observable<readonly AccessPermission[]> {

        if (!isTenantAccessContext(context)) {

            return this.invalidRequest(
                'Contexto do estabelecimento inválido.'
            );
        }

        const tenantId =
            context.tenantId.toLowerCase();

        return this.getValidated(
            `${this.tenantUrl(tenantId)}/permissions`,
            withAuthenticationContext(
                context.authenticationContext
            ),
            (
                value: unknown
            ): value is readonly AccessPermission[] =>
                isAccessPermissionList(
                    value,
                    'TENANT'
                )
        );
    }

    findTenantRolePermissions(
        context: TenantAccessContext,
        roleId: string
    ): Observable<AccessRolePermissionsResponse> {

        if (!isTenantAccessContext(context)) {

            return this.invalidRequest(
                'Contexto do estabelecimento inválido.'
            );
        }

        if (!isAccessUuid(roleId)) {

            return this.invalidRequest(
                'Identificador do papel inválido.'
            );
        }

        const tenantId =
            context.tenantId.toLowerCase();

        const normalizedRoleId =
            roleId.toLowerCase();

        return this.getValidated(
            `${this.tenantUrl(tenantId)}/roles/${normalizedRoleId}/permissions`,
            withAuthenticationContext(
                context.authenticationContext
            ),
            (
                value: unknown
            ): value is AccessRolePermissionsResponse =>
                isAccessRolePermissionsResponse(
                    value,
                    tenantId,
                    normalizedRoleId
                )
        );
    }

    findTenantUserRoles(
        context: TenantAccessContext,
        userId: string
    ): Observable<AccessUserRolesResponse> {

        if (!isTenantAccessContext(context)) {

            return this.invalidRequest(
                'Contexto do estabelecimento inválido.'
            );
        }

        if (!isAccessUuid(userId)) {

            return this.invalidRequest(
                'Identificador do usuário inválido.'
            );
        }

        const tenantId =
            context.tenantId.toLowerCase();

        const normalizedUserId =
            userId.toLowerCase();

        return this.getValidated(
            `${this.tenantUrl(tenantId)}/users/${normalizedUserId}/roles`,
            withAuthenticationContext(
                context.authenticationContext
            ),
            (
                value: unknown
            ): value is AccessUserRolesResponse =>
                isAccessUserRolesResponse(
                    value,
                    tenantId,
                    normalizedUserId
                )
        );
    }

    findTenantUserPermissions(
        context: TenantAccessContext,
        userId: string
    ): Observable<AccessUserPermissionsResponse> {

        if (!isTenantAccessContext(context)) {

            return this.invalidRequest(
                'Contexto do estabelecimento inválido.'
            );
        }

        if (!isAccessUuid(userId)) {

            return this.invalidRequest(
                'Identificador do usuário inválido.'
            );
        }

        const tenantId =
            context.tenantId.toLowerCase();

        const normalizedUserId =
            userId.toLowerCase();

        return this.getValidated(
            `${this.tenantUrl(tenantId)}/users/${normalizedUserId}/permissions`,
            withAuthenticationContext(
                context.authenticationContext
            ),
            (
                value: unknown
            ): value is AccessUserPermissionsResponse =>
                isAccessUserPermissionsResponse(
                    value,
                    tenantId,
                    normalizedUserId
                )
        );
    }

    // =====================================================
    // MÉTODOS INTERNOS
    // =====================================================

    private tenantUrl(
        tenantId: string
    ): string {

        return `${this.baseUrl}/tenants/${tenantId}`;
    }

    private paginationParams(
        page: number,
        size: number
    ): HttpParams {

        return new HttpParams()
            .set('page', page.toString())
            .set('size', size.toString());
    }

    private getValidated<T>(
        url: string,
        context: HttpContext,
        validator: (value: unknown) => value is T,
        params: HttpParams = new HttpParams()
    ): Observable<T> {

        return this.http.get<unknown>(
            url,
            {
                context,
                params
            }
        ).pipe(

            map((response: unknown): T => {

                if (!validator(response)) {

                    throw new TypeError(
                        'Resposta inválida da API de gestão de acessos.'
                    );
                }

                return response;
            })
        );
    }

    private invalidRequest<T>(
        message: string
    ): Observable<T> {

        return throwError(
            () => new TypeError(message)
        );
    }
}
