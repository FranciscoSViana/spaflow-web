import { RecordIdentity } from '../../../../shared/models/record-identity.model';
import {
    BookingStatus
} from './booking-status.model';

export const BOOKING_ACTOR_TYPES = Object.freeze([

    'ADMIN_USER',

    'PUBLIC_CUSTOMER',

    'SYSTEM',

    'LEGACY_UNSPECIFIED'

] as const);

export type BookingActorType =
    typeof BOOKING_ACTOR_TYPES[number];

const BOOKING_ACTOR_TYPE_INDEX:
    ReadonlySet<string> =
    new Set<string>(BOOKING_ACTOR_TYPES);

export const BOOKING_ACTOR_TYPE_LABELS:
    Readonly<Record<BookingActorType, string>> =
    Object.freeze({

        ADMIN_USER:
            'Administrador',

        PUBLIC_CUSTOMER:
            'Cliente',

        SYSTEM:
            'Sistema',

        LEGACY_UNSPECIFIED:
            'Registro histórico'

    });

export function isBookingActorType(
    value: unknown
): value is BookingActorType {

    return typeof value === 'string'
        && BOOKING_ACTOR_TYPE_INDEX.has(value);
}

export interface BookingStatusHistory {

    readonly id: string;

    readonly tenantId: string;

    readonly bookingId: string;
    readonly bookingRecordNumber?: string | null;
    readonly actorIdentity?: RecordIdentity | null;

    readonly previousStatus: BookingStatus | null;

    readonly newStatus: BookingStatus;

    readonly changedBy: string | null;

    readonly reason: string | null;

    readonly changedAt: string;

    readonly actorType: BookingActorType;

    readonly actorCustomerId: string | null;
}
