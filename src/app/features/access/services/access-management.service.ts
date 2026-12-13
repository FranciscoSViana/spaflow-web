import { Injectable, inject } from '@angular/core';

import {
  HttpClient,
  HttpResponse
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
  AssignAccessRoleRequest,
  ChangeAccessRolePermissionRequest,
  CreateAccessRoleRequest,
  SetAccessPermissionOverrideRequest
} from '../requests/access-management.request';

import {
  CreateAccessRoleResponse
} from '../responses/access-management.response';

import {
  isAccessUuid,
  isAssignAccessRoleRequest,
  isChangeAccessRolePermissionRequest,
  isPlatformAccessContext,
  isSetAccessPermissionOverrideRequest,
  isTenantAccessContext,
  normalizeCreateAccessRoleRequest
} from '../validators/access-request.validator';

import {
  isCreateAccessRoleResponse
} from '../validators/access-response.validator';

@Injectable({
  providedIn: 'root'
})
export class AccessManagementService {

  private readonly http = inject(HttpClient);

  private readonly baseUrl =
    `${environment.apiUrl}/access`;

  // =====================================================
  // CRIAÇÃO DE PAPÉIS
  // =====================================================

  createTenantRole(
    context: TenantAccessContext,
    request: CreateAccessRoleRequest
  ): Observable<CreateAccessRoleResponse> {

    if (!isTenantAccessContext(context)) {

      return this.invalidRequest(
        'Contexto do estabelecimento inválido.'
      );
    }

    let payload: CreateAccessRoleRequest;

    try {

      payload =
        normalizeCreateAccessRoleRequest(request);

    } catch {

      return this.invalidRequest(
        'Código ou nome do papel inválido.'
      );
    }

    const tenantId =
      context.tenantId.toLowerCase();

    return this.http.post<unknown>(
      `${this.tenantUrl(tenantId)}/roles`,
      payload,
      {
        context: withAuthenticationContext(
          context.authenticationContext
        ),
        observe: 'response'
      }
    ).pipe(

      map((
        response: HttpResponse<unknown>
      ): CreateAccessRoleResponse => {

        if (
          response.status !== 201
          || !isCreateAccessRoleResponse(
            response.body
          )
        ) {

          throw new TypeError(
            'Resposta inválida da criação do papel.'
          );
        }

        return response.body;
      })
    );
  }

  // =====================================================
  // PERMISSÕES DOS PAPÉIS
  // =====================================================

  changeTenantRolePermission(
    context: TenantAccessContext,
    roleId: string,
    request: ChangeAccessRolePermissionRequest
  ): Observable<void> {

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

    if (
      !isChangeAccessRolePermissionRequest(
        request
      )
    ) {

      return this.invalidRequest(
        'Alteração de permissão inválida.'
      );
    }

    const tenantId =
      context.tenantId.toLowerCase();

    const normalizedRoleId =
      roleId.toLowerCase();

    const payload:
      ChangeAccessRolePermissionRequest = {

        permission: request.permission,

        enabled: request.enabled
      };

    return this.expectNoContent(

      this.http.put<unknown>(
        `${this.tenantUrl(tenantId)}/roles/${normalizedRoleId}/permissions`,
        payload,
        {
          context: withAuthenticationContext(
            context.authenticationContext
          ),
          observe: 'response'
        }
      )
    );
  }

  // =====================================================
  // ATRIBUIÇÃO DE PAPÉIS
  // =====================================================

  assignTenantUserRole(
    context: TenantAccessContext,
    userId: string,
    request: AssignAccessRoleRequest
  ): Observable<void> {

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

    if (!isAssignAccessRoleRequest(request)) {

      return this.invalidRequest(
        'Atribuição de papel inválida.'
      );
    }

    const tenantId =
      context.tenantId.toLowerCase();

    const normalizedUserId =
      userId.toLowerCase();

    const payload: AssignAccessRoleRequest = {

      roleId: request.roleId.toLowerCase()
    };

    return this.expectNoContent(

      this.http.post<unknown>(
        `${this.tenantUrl(tenantId)}/users/${normalizedUserId}/roles`,
        payload,
        {
          context: withAuthenticationContext(
            context.authenticationContext
          ),
          observe: 'response'
        }
      )
    );
  }

  removeTenantUserRole(
    context: TenantAccessContext,
    userId: string,
    roleId: string
  ): Observable<void> {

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

    if (!isAccessUuid(roleId)) {

      return this.invalidRequest(
        'Identificador do papel inválido.'
      );
    }

    const tenantId =
      context.tenantId.toLowerCase();

    const normalizedUserId =
      userId.toLowerCase();

    const normalizedRoleId =
      roleId.toLowerCase();

    return this.expectNoContent(

      this.http.delete<unknown>(
        `${this.tenantUrl(tenantId)}/users/${normalizedUserId}/roles/${normalizedRoleId}`,
        {
          context: withAuthenticationContext(
            context.authenticationContext
          ),
          observe: 'response'
        }
      )
    );
  }

  // =====================================================
  // OVERRIDES DE PERMISSÕES
  // =====================================================

  setTenantUserPermissionOverride(
    context: TenantAccessContext,
    userId: string,
    request: SetAccessPermissionOverrideRequest
  ): Observable<void> {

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

    if (
      !isSetAccessPermissionOverrideRequest(
        request
      )
    ) {

      return this.invalidRequest(
        'Override de permissão inválido.'
      );
    }

    const tenantId =
      context.tenantId.toLowerCase();

    const normalizedUserId =
      userId.toLowerCase();

    const payload:
      SetAccessPermissionOverrideRequest = {

        permission: request.permission,

        effect: request.effect
      };

    return this.expectNoContent(

      this.http.put<unknown>(
        `${this.tenantUrl(tenantId)}/users/${normalizedUserId}/permissions`,
        payload,
        {
          context: withAuthenticationContext(
            context.authenticationContext
          ),
          observe: 'response'
        }
      )
    );
  }

  // =====================================================
  // ATRIBUIÇÃO GLOBAL DE PAPÉIS
  // =====================================================

  assignPlatformUserRole(
    context: PlatformAccessContext,
    userId: string,
    request: AssignAccessRoleRequest
  ): Observable<void> {

    if (!isPlatformAccessContext(context)) {

      return this.invalidRequest(
        'Contexto global inválido.'
      );
    }

    if (!isAccessUuid(userId)) {

      return this.invalidRequest(
        'Identificador do usuário inválido.'
      );
    }

    if (!isAssignAccessRoleRequest(request)) {

      return this.invalidRequest(
        'Atribuição de papel global inválida.'
      );
    }

    const normalizedUserId =
      userId.toLowerCase();

    const payload: AssignAccessRoleRequest = {

      roleId: request.roleId.toLowerCase()
    };

    return this.expectNoContent(

      this.http.put<unknown>(
        `${this.baseUrl}/platform/users/${normalizedUserId}/role`,
        payload,
        {
          context: withAuthenticationContext(
            'PLATFORM'
          ),
          observe: 'response'
        }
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

  private expectNoContent(
    response$: Observable<HttpResponse<unknown>>
  ): Observable<void> {

    return response$.pipe(

      map((response: HttpResponse<unknown>): void => {

        if (
          response.status !== 204
          || response.body !== null
        ) {

          throw new TypeError(
            'Resposta inválida da operação de gestão de acessos.'
          );
        }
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
