export type AccessAuthenticationContext =
    | 'PLATFORM'
    | 'TENANT';

export interface PlatformAccessContext {
    readonly authenticationContext: 'PLATFORM';
}

export interface TenantAccessContext {
    readonly authenticationContext: AccessAuthenticationContext;
    readonly tenantId: string;
}
