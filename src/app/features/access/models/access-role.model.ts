export interface AccessRole {

    readonly id: string;

    readonly tenantId: string | null;

    readonly code: string;

    readonly displayName: string;

    readonly systemRole: boolean;

    readonly protectedRole: boolean;
}
