import {
    ServiceStatus
} from './service-status.model';

export interface SpaService {

    readonly id: string;
    readonly recordNumber?: string;

    readonly categoryId: string;

    readonly name: string;

    readonly description: string | null;

    readonly durationMinutes: number;

    readonly bufferBeforeMinutes: number;

    readonly bufferAfterMinutes: number;

    readonly price: number;

    readonly status: ServiceStatus;

    readonly publicVisible: boolean;

    readonly createdAt: string;

    readonly updatedAt: string;
}
