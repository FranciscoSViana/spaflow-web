import {
    TenantRoutePermission
} from './tenant-route-permission.model';

export interface AdminNavigationItem {

    readonly id: string;

    readonly label: string;

    readonly path: string;

    readonly requirement: TenantRoutePermission;
}

export interface AdminNavigationGroup {

    readonly id: string;

    readonly label: string;

    readonly items: readonly AdminNavigationItem[];
}
