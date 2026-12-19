import { RecordIdentity } from '../../../../shared/models/record-identity.model';
export type PlatformAuditSource =
    'ACCESS'
    | 'SECURITY';

export type PlatformAuditOutcome =
    'SUCCESS'
    | 'FAILURE';

export interface PlatformAuditEvent {

    readonly id: string;
    readonly actorIdentity?: RecordIdentity | null;
    readonly targetIdentity?: RecordIdentity | null;
    readonly tenantIdentity?: RecordIdentity | null;

    readonly source: PlatformAuditSource;

    readonly actorUserId: string | null;

    readonly targetUserId: string | null;

    readonly tenantId: string | null;

    readonly action: string;

    readonly outcome: PlatformAuditOutcome | null;

    readonly createdAt: string;
}
