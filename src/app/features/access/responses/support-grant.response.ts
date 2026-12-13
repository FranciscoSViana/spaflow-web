import {
    SupportGrant
} from '../models/support-grant.model';

export interface SupportGrantPageResponse {

    readonly content: readonly SupportGrant[];

    readonly page: number;

    readonly size: number;

    readonly totalElements: number;

    readonly totalPages: number;
}
