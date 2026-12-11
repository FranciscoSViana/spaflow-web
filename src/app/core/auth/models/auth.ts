export type AuthenticationContext =
    | 'PLATFORM'
    | 'TENANT'
    | 'CUSTOMER';

export type PlatformRole =
    | 'PLATFORM_OWNER'
    | 'PLATFORM_ADMIN'
    | 'PLATFORM_SUPPORT'
    | 'PLATFORM_AUDITOR';

export type TenantRole =
    | 'TENANT_OWNER'
    | 'TENANT_ADMIN'
    | 'TENANT_MANAGER'
    | 'TENANT_STAFF';

export type AuthenticationRole =
    | PlatformRole
    | TenantRole
    | 'CUSTOMER';

export type AuthenticationStatus =
    | 'unknown'
    | 'authenticated'
    | 'anonymous';

export interface LoginRequest {
    readonly email: string;
    readonly password: string;
    readonly tenantId?: string;
}

export interface CsrfResponse {
    readonly headerName: string;
    readonly token: string;
}

export interface AuthResponse {
    readonly accessToken: string;
    readonly tokenType: string;
    readonly userId: string;
    readonly tenantId?: string | null;
    readonly fullName: string;
    readonly email: string;
    readonly role: AuthenticationRole;
    readonly context?: AuthenticationContext;
}

export interface AuthenticatedUser {
    readonly userId: string;
    readonly tenantId: string | null;
    readonly fullName: string;
    readonly email: string;
    readonly role: AuthenticationRole;
    readonly context: AuthenticationContext;
}

export interface EligibleTenant {
    readonly tenantId: string;
    readonly name: string;
    readonly slug: string;
    readonly role: TenantRole;
}

export interface TenantSelectionResponse {
    readonly status: 'TENANT_SELECTION_REQUIRED';
    readonly selectionToken: string;
    readonly expiresAt: string;
    readonly tenants: readonly EligibleTenant[];
}

export interface SelectTenantRequest {
    readonly selectionToken: string;
    readonly tenantId: string;
}

export type LoginResult =
    | AuthResponse
    | TenantSelectionResponse;

export interface RegisterCustomerRequest {
    readonly fullName: string;
    readonly email: string;
    readonly password: string;
}

export interface CustomerEmailRequest {
    readonly email: string;
}

export interface CustomerTokenPasswordRequest {
    readonly token: string;
    readonly password: string;
}

export function isTenantSelection(
    response: LoginResult
): response is TenantSelectionResponse {
    return 'status' in response
        && response.status === 'TENANT_SELECTION_REQUIRED';
}

export const CONTEXT_ROLES: Readonly<
    Record<AuthenticationContext, readonly AuthenticationRole[]>
> = {
    PLATFORM: [
        'PLATFORM_OWNER',
        'PLATFORM_ADMIN',
        'PLATFORM_SUPPORT',
        'PLATFORM_AUDITOR'
    ],
    TENANT: [
        'TENANT_OWNER',
        'TENANT_ADMIN',
        'TENANT_MANAGER',
        'TENANT_STAFF'
    ],
    CUSTOMER: [
        'CUSTOMER'
    ]
};

export const AUTH_CONTEXT_ROUTES: Readonly<
    Record<AuthenticationContext, {
        readonly login: string;
        readonly home: string;
        readonly endpoint: string;
    }>
> = {
    PLATFORM: {
        login: '/platform/login',
        home: '/platform/overview',
        endpoint: '/platform/auth'
    },
    TENANT: {
        login: '/admin/login',
        home: '/admin/dashboard',
        endpoint: '/auth'
    },
    CUSTOMER: {
        login: '/customer/login',
        home: '/customer/dashboard',
        endpoint: '/customer/auth'
    }
};
