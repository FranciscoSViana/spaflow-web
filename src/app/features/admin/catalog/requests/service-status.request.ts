import {
    ServiceStatus
} from '../models/service-status.model';

export interface ServiceStatusRequest {

    readonly status: ServiceStatus;
}
