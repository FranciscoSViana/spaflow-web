import {
    Injectable,
    inject
} from '@angular/core';

import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    Observable,
    defer,
    map,
    throwError
} from 'rxjs';

import {
    AccessManagementService
} from '../../services/access-management.service';

import {
    isAccessUuid,
    isAssignAccessRoleRequest,
    isChangeAccessRolePermissionRequest,
    isSetAccessPermissionOverrideRequest,
    normalizeCreateAccessRoleRequest
} from '../../validators/access-request.validator';

import {
    TenantAccessOperation,
    TenantAccessOperationConfirmation,
    TenantAccessOperationResult
} from '../models/tenant-access-operation.model';

import {
    TenantAccessSessionSnapshot
} from '../models/tenant-access-session.model';

import {
    TenantAccessSessionService
} from './tenant-access-session.service';

@Injectable({
    providedIn: 'root'
})
export class TenantAccessOperationService {

    private readonly management = inject(
        AccessManagementService
    );

    private readonly session = inject(
        TenantAccessSessionService
    );

    prepare(
        snapshot: TenantAccessSessionSnapshot,
        operation: TenantAccessOperation
    ): TenantAccessOperationConfirmation {

        if (!this.session.isCurrent(snapshot)) {

            throw new TypeError(
                'Sessão administrativa inválida ou expirada.'
            );
        }

        const normalizedOperation = this.normalizeOperation(
            operation
        );

        return Object.freeze({

            session: Object.freeze({

                context: Object.freeze({

                    authenticationContext:
                        snapshot.context.authenticationContext,

                    tenantId:
                        snapshot.context.tenantId
                }),

                userId: snapshot.userId,

                generation: snapshot.generation
            }),

            operation: normalizedOperation
        });
    }

    execute(
        confirmation: TenantAccessOperationConfirmation,
        currentPageSession: TenantAccessSessionSnapshot
    ): Observable<TenantAccessOperationResult> {

        return defer(() => {

            if (
                !this.session.sameSession(
                    confirmation.session,
                    currentPageSession
                )
                || !this.session.isCurrent(
                    confirmation.session
                )
            ) {

                return throwError(() => new TypeError(
                    'O contexto administrativo foi alterado.'
                ));
            }

            const operation = this.normalizeOperation(
                confirmation.operation
            );

            const context = confirmation.session.context;

            switch (operation.type) {

                case 'CREATE_ROLE':

                    return this.management
                        .createTenantRole(
                            context,
                            operation.request
                        )
                        .pipe(

                            map(response => ({

                                createdRoleId: response.id
                            }))
                        );

                case 'CHANGE_ROLE_PERMISSION':

                    return this.management
                        .changeTenantRolePermission(

                            context,

                            operation.roleId,

                            operation.request
                        )
                        .pipe(

                            map(() => this.emptyResult())
                        );

                case 'ASSIGN_USER_ROLE':

                    return this.management
                        .assignTenantUserRole(

                            context,

                            operation.userId,

                            operation.request
                        )
                        .pipe(

                            map(() => this.emptyResult())
                        );

                case 'REMOVE_USER_ROLE':

                    return this.management
                        .removeTenantUserRole(

                            context,

                            operation.userId,

                            operation.roleId
                        )
                        .pipe(

                            map(() => this.emptyResult())
                        );

                case 'SET_PERMISSION_OVERRIDE':

                    return this.management
                        .setTenantUserPermissionOverride(

                            context,

                            operation.userId,

                            operation.request
                        )
                        .pipe(

                            map(() => this.emptyResult())
                        );
            }
        });
    }

    isUncertainError(error: unknown): boolean {

        if (!(error instanceof HttpErrorResponse)) {
            return true;
        }

        return error.status === 0

            || error.status === 408

            || error.status >= 500

            || (
                error.status >= 200
                && error.status < 300
            );
    }

    private normalizeOperation(
        operation: TenantAccessOperation
    ): TenantAccessOperation {

        switch (operation.type) {

            case 'CREATE_ROLE': {

                const request = normalizeCreateAccessRoleRequest(
                    operation.request
                );

                if (request.code === 'TENANT_OWNER') {

                    throw new TypeError(
                        'O papel TENANT_OWNER é reservado.'
                    );
                }

                return Object.freeze({

                    type: 'CREATE_ROLE',

                    request: Object.freeze({

                        code: request.code,

                        name: request.name
                    })
                });
            }

            case 'CHANGE_ROLE_PERMISSION': {

                const roleId = this.normalizeUuid(
                    operation.roleId
                );

                if (
                    !isChangeAccessRolePermissionRequest(
                        operation.request
                    )
                ) {

                    throw new TypeError(
                        'Alteração de permissão inválida.'
                    );
                }

                return Object.freeze({

                    type: 'CHANGE_ROLE_PERMISSION',

                    roleId,

                    request: Object.freeze({

                        permission:
                            operation.request.permission,

                        enabled:
                            operation.request.enabled
                    })
                });
            }

            case 'ASSIGN_USER_ROLE': {

                const userId = this.normalizeUuid(
                    operation.userId
                );

                if (
                    !isAssignAccessRoleRequest(
                        operation.request
                    )
                ) {

                    throw new TypeError(
                        'Atribuição de papel inválida.'
                    );
                }

                return Object.freeze({

                    type: 'ASSIGN_USER_ROLE',

                    userId,

                    request: Object.freeze({

                        roleId: this.normalizeUuid(
                            operation.request.roleId
                        )
                    })
                });
            }

            case 'REMOVE_USER_ROLE': {

                return Object.freeze({

                    type: 'REMOVE_USER_ROLE',

                    userId: this.normalizeUuid(
                        operation.userId
                    ),

                    roleId: this.normalizeUuid(
                        operation.roleId
                    )
                });
            }

            case 'SET_PERMISSION_OVERRIDE': {

                const userId = this.normalizeUuid(
                    operation.userId
                );

                if (
                    !isSetAccessPermissionOverrideRequest(
                        operation.request
                    )
                ) {

                    throw new TypeError(
                        'Exceção de permissão inválida.'
                    );
                }

                return Object.freeze({

                    type: 'SET_PERMISSION_OVERRIDE',

                    userId,

                    request: Object.freeze({

                        permission:
                            operation.request.permission,

                        effect:
                            operation.request.effect
                    })
                });
            }

            default:

                throw new TypeError(
                    'Operação administrativa desconhecida.'
                );
        }
    }

    private normalizeUuid(value: string): string {

        if (!isAccessUuid(value)) {

            throw new TypeError(
                'Identificador administrativo inválido.'
            );
        }

        return value.toLowerCase();
    }

    private emptyResult(): TenantAccessOperationResult {

        return {

            createdRoleId: null
        };
    }
}
