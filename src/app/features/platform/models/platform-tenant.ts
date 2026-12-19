export interface PlatformTenant {

    readonly id: string;
    readonly recordNumber?: string;

    readonly name: string;

    readonly slug: string;

    readonly status: string;

    readonly timezone: string;

    readonly createdAt: string;

    readonly updatedAt: string;
}

export interface PlatformTenantPage {

    readonly content: readonly PlatformTenant[];

    readonly page: number;

    readonly size: number;

    readonly totalElements: number;

    readonly totalPages: number;
}

export interface CreatePlatformTenantRequest {

    readonly name: string;

    readonly slug: string;

    readonly timezone: string;
}

export interface PlatformTenantPageQuery {

    readonly page: number;

    readonly size: number;
}
