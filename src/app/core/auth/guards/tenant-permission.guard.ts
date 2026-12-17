import {
    inject
} from '@angular/core';

import {
    CanActivateFn,
    Router
} from '@angular/router';

import {
    catchError,
    defaultIfEmpty,
    defer,
    map,
    of,
    switchMap,
    take
} from 'rxjs';

import {
    AuthService
} from '../services/auth';

import {
    TenantPermissionService
} from '../services/tenant-permission.service';

import {
    CONTEXT_ROLES
} from '../models/auth';

import {
    resolveRouteContext
} from './auth-guard';

import {
    evaluateTenantRoutePermissions,
    resolveTenantRoutePermissions
} from '../policies/tenant-route-permission.policy';

import {
    isTenantPermissionUuid
} from '../validators/tenant-permission-response.validator';

export const tenantPermissionGuard:
    CanActivateFn = (route, state) => {

        const auth = inject(AuthService);

        const router = inject(Router);

        const permissions =
            inject(TenantPermissionService);

        const denied =
            router.createUrlTree(['/403']);

        const login =
            router.createUrlTree(
                ['/admin/login'],
                {
                    queryParams: {

                        returnUrl: state.url
                    }
                }
            );

        return defer(() => {

            if (
                resolveRouteContext(route)
                !== 'TENANT'
            ) {

                return of(denied);
            }

            const requirements =
                resolveTenantRoutePermissions(
                    route
                );

            if (requirements === null) {

                return of(denied);
            }

            /*
             * Não depende da ordem de execução
             * dos demais guards.
             */
            return auth.restoreSession(
                'TENANT'
            ).pipe(

                take(1),

                switchMap(authenticated => {

                    if (
                        !authenticated
                        || !auth.isAuthenticated(
                            'TENANT'
                        )
                    ) {

                        return of(login);
                    }

                    if (
                        auth.busy('TENANT')
                        || !auth.hasRole(
                            CONTEXT_ROLES.TENANT,
                            'TENANT'
                        )
                    ) {

                        return of(denied);
                    }

                    const user =
                        auth.user('TENANT');

                    const generation =
                        auth.generation('TENANT');

                    if (
                        user === null
                        || user.context !== 'TENANT'
                        || !isTenantPermissionUuid(
                            user.userId
                        )
                        || !isTenantPermissionUuid(
                            user.tenantId
                        )
                        || !Number.isSafeInteger(
                            generation
                        )
                        || generation < 0
                    ) {

                        return of(denied);
                    }

                    const userId = user.userId;

                    const tenantId = user.tenantId;

                    const sameSession =
                        (): boolean => {

                            const current =
                                auth.user('TENANT');

                            return auth.isAuthenticated(
                                'TENANT'
                            )

                                && !auth.busy(
                                    'TENANT'
                                )

                                && auth.generation(
                                    'TENANT'
                                ) === generation

                                && current?.context
                                === 'TENANT'

                                && current?.userId
                                === userId

                                && current?.tenantId
                                === tenantId

                                && auth.hasRole(
                                    CONTEXT_ROLES.TENANT,
                                    'TENANT'
                                );
                        };

                    /*
                     * Atualiza as permissões durante
                     * a ativação de uma rota protegida.
                     */
                    return permissions.refresh().pipe(

                        take(1),

                        map(response => {

                            if (
                                !sameSession()
                                || response.userId
                                !== userId
                                || response.tenantId
                                !== tenantId
                                || !permissions.ready()
                            ) {

                                return denied;
                            }

                            return evaluateTenantRoutePermissions(
                                requirements,
                                permissions
                            )

                                ? true

                                : denied;
                        })
                    );
                })
            );
        }).pipe(

            defaultIfEmpty(denied),

            catchError(() => {

                if (
                    !auth.isAuthenticated('TENANT')
                ) {

                    return of(login);
                }

                return of(denied);
            })
        );
    };
    