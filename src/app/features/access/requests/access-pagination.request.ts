export interface AccessPaginationRequest {

    readonly page: number;

    readonly size: number;
}

export const DEFAULT_ACCESS_PAGINATION:
    Readonly<AccessPaginationRequest> = Object.freeze({

        page: 0,

        size: 20
    });

export const MAX_ACCESS_PAGE_SIZE = 100;

export const MAX_ACCESS_PAGE_NUMBER = 2_147_483_647;
