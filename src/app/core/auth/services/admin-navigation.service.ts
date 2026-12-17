import {
    computed,
    inject,
    Injectable
} from '@angular/core';

import {
    AuthService
} from './auth';

import {
    TenantPermissionService
} from './tenant-permission.service';

import {
    CONTEXT_ROLES
} from '../models/auth';

import {
    AdminNavigationGroup
} from '../models/admin-navigation-item.model';

import {
    ADMIN_NAVIGATION_GROUPS
} from '../constants/admin-navigation.constants';

import {
    evaluateTenantRoutePermissions
} from '../policies/tenant-route-permission.policy';

const EMPTY_GROUPS:
    readonly AdminNavigationGroup[] = Object.freeze([]);

@Injectable({
    providedIn: 'root'
})
export class AdminNavigationService {

    private readonly auth = inject(AuthService);

    private readonly permissions =
        inject(TenantPermissionService);

    readonly groups = computed<
        readonly AdminNavigationGroup[]
    >(() => {

        if (
            !this.auth.isAuthenticated('TENANT')
            || this.auth.busy('TENANT')
            || !this.auth.hasRole(
                CONTEXT_ROLES.TENANT,
                'TENANT'
            )
            || !this.permissions.ready()
        ) {

            return EMPTY_GROUPS;
        }

        const groups = ADMIN_NAVIGATION_GROUPS

            .map(group => {

                const items = group.items.filter(
                    item => evaluateTenantRoutePermissions(
                        [item.requirement],
                        this.permissions
                    )
                );

                return Object.freeze({

                    id: group.id,

                    label: group.label,

                    items: Object.freeze(items)
                });
            })

            .filter(group => group.items.length > 0);

        return Object.freeze(groups);
    });

    readonly firstAuthorizedPath =
        computed<string | null>(() => {

            const groups = this.groups();

            return groups[0]?.items[0]?.path ?? null;
        });

    readonly hasNavigation = computed<boolean>(
        () => this.groups().length > 0
    );

    readonly loading = computed<boolean>(
        () => this.permissions.loading()
    );

    readonly ready = computed<boolean>(
        () => this.permissions.ready()
    );

    readonly failed = computed<boolean>(
        () => this.permissions.status() === 'error'
    );
}
