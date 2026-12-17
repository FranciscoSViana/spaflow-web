import { inject } from '@angular/core';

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
    AdminNavigationService
} from '../services/admin-navigation.service';

import {
    CONTEXT_ROLES
} from '../models/auth';

import {
    resolveRouteContext
} from './auth-guard';

import {
    isTenantPermissionUuid
} from '../validators/tenant-permission-response.validator';

export const adminEntryGuard: CanActivateFn =
    (route, state) => {

        const auth = inject(AuthService);

        const permissions =
            inject(TenantPermissionService);

        const navigation =
            inject(AdminNavigationService);

        const router = inject(Router);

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
                resolveRouteContext(route) !== 'TENANT'
            ) {

                return of(denied);
            }

            return auth.restoreSession('TENANT').pipe(

                take(1),

                switchMap(authenticated => {

                    if (
                        !authenticated
                        || !auth.isAuthenticated('TENANT')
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

                    const user = auth.user('TENANT');

                    const generation =
                        auth.generation('TENANT');

                    if (
                        user === null
                        || user.context !== 'TENANT'
                        || !isTenantPermissionUuid(user.userId)
                        || !isTenantPermissionUuid(user.tenantId)
                        || !Number.isSafeInteger(generation)
                        || generation < 0
                    ) {

                        return of(denied);
                    }

                    const userId = user.userId;

                    const tenantId = user.tenantId;

                    return permissions.refresh().pipe(

                        take(1),

                        map(response => {

                            const current =
                                auth.user('TENANT');

                            if (
                                !auth.isAuthenticated('TENANT')
                                || auth.busy('TENANT')
                                || !auth.hasRole(
                                    CONTEXT_ROLES.TENANT,
                                    'TENANT'
                                )
                                || auth.generation('TENANT')
                                !== generation
                                || current?.context !== 'TENANT'
                                || current?.userId !== userId
                                || current?.tenantId !== tenantId
                                || response.userId !== userId
                                || response.tenantId !== tenantId
                                || !permissions.ready()
                            ) {

                                return denied;
                            }

                            const destination =
                                navigation.firstAuthorizedPath();

                            if (destination === null) {

                                return denied;
                            }

                            return router.parseUrl(destination);
                        })
                    );
                })
            );

        }).pipe(

            defaultIfEmpty(denied),

            catchError(() => of(

                auth.isAuthenticated('TENANT')

                    ? denied

                    : login
            ))
        );
    };
    