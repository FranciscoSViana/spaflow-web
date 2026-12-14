import {
    PlatformAuditSource
} from '../models/platform-audit-event.model';

export const PLATFORM_AUDIT_MAX_PAGE = 10000;

export const PLATFORM_AUDIT_MAX_PAGE_SIZE = 100;

export const PLATFORM_AUDIT_MAX_PERIOD_DAYS = 90;

export interface PlatformAuditQueryRequest {

    readonly from: string;

    readonly to: string;

    readonly source?: PlatformAuditSource;

    readonly tenantId?: string;

    readonly actorUserId?: string;

    readonly action?: string;

    readonly page: number;

    readonly size: number;
}
