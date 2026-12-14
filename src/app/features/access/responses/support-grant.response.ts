import {
    SupportGrant
} from '../models/support-grant.model';

import {
    SupportGrantPermissionCatalog
} from '../models/support-grant-permission.model';

export interface SupportGrantPageResponse {

    readonly content: readonly SupportGrant[];

    readonly page: number;

    readonly size: number;

    readonly totalElements: number;

    readonly totalPages: number;
}

export type SupportGrantPermissionCatalogResponse =
    SupportGrantPermissionCatalog;
