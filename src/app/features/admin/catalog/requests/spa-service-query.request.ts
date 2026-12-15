import {
    ServiceStatus
} from '../models/service-status.model';

export interface SpaServiceQueryRequest {

    readonly search?: string;

    readonly categoryId?: string;

    readonly status?: ServiceStatus;

    readonly page: number;

    readonly size: number;
}
