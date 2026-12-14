import {
    PlatformAuditEvent
} from '../models/platform-audit-event.model';

export interface PlatformAuditPageResponse {

    readonly content: readonly PlatformAuditEvent[];

    readonly page: number;

    readonly size: number;

    readonly totalElements: number;

    readonly totalPages: number;
}
