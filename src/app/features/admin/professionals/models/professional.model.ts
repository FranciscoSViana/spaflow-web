import {
    ProfessionalStatus
} from './professional-status.model';

export interface Professional {

    readonly id: string;
    readonly recordNumber?: string;

    readonly fullName: string;

    readonly email: string | null;

    readonly phone: string | null;

    readonly biography: string | null;

    readonly status: ProfessionalStatus;

    readonly publicVisible: boolean;

    readonly createdAt: string;

    readonly updatedAt: string;
}
