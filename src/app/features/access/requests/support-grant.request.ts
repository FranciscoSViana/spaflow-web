import {
    SupportGrantStatus
} from '../models/support-grant.model';

import {
    AccessPaginationRequest
} from './access-pagination.request';

export interface CreateSupportGrantRequest {

    readonly userId: string;

    readonly tenantId: string;

    readonly reason: string;

    readonly expiresAt: string;

    readonly permissionCodes: readonly string[];
}

export interface SupportGrantQueryRequest
    extends AccessPaginationRequest {

    readonly userId?: string;

    readonly tenantId?: string;

    readonly status?: SupportGrantStatus;
}
