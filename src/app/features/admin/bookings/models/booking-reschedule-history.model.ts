import { BookingActorType } from './booking-status-history.model';
import { RecordIdentity } from '../../../../shared/models/record-identity.model';

export interface BookingRescheduleHistory {
    readonly id: string;
    readonly bookingId: string;
    readonly previousStart: string;
    readonly previousEnd: string;
    readonly newStart: string;
    readonly newEnd: string;
    readonly changedBy: string | null;
    readonly reason: string | null;
    readonly changedAt: string;
    readonly actorType: BookingActorType;
    readonly actorCustomerId: string | null;
    readonly bookingRecordNumber?: string | null;
    readonly actorIdentity?: RecordIdentity | null;
}
