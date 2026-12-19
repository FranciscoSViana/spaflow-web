import { RecordIdentity } from '../../../shared/models/record-identity.model';
export type SupportGrantStatus =

    | 'ACTIVE'

    | 'EXPIRED'

    | 'REVOKED';

export interface SupportGrant {

    readonly id: string;
    readonly recordNumber?: string | null;
    readonly userIdentity?: RecordIdentity | null;
    readonly tenantIdentity?: RecordIdentity | null;
    readonly grantedByIdentity?: RecordIdentity | null;

    readonly userId: string;

    readonly tenantId: string;

    readonly grantedBy: string;

    readonly reason: string;

    readonly expiresAt: string;

    readonly revokedAt: string | null;

    readonly createdAt: string;

    readonly status: SupportGrantStatus;

    readonly permissionCodes: readonly string[];
}

export const MAX_SUPPORT_GRANT_REASON_LENGTH = 500;

export const MAX_SUPPORT_GRANT_DURATION_HOURS = 24;
