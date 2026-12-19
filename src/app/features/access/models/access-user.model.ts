export type AccessUserStatus =
    | 'ACTIVE'
    | 'BLOCKED'
    | 'DISABLED';

export type AccessMembershipStatus =
    | 'ACTIVE'
    | 'SUSPENDED'
    | 'REVOKED';

export interface AccessUser {

    readonly id: string;
    readonly recordNumber?: string | null;

    readonly fullName: string;

    readonly email: string;

    readonly userStatus: AccessUserStatus;

    readonly emailVerified: boolean;

    readonly membershipStatus: AccessMembershipStatus;

    readonly membershipRole: string;
}
