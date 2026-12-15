import {
    Professional
} from './professional.model';

export interface ProfessionalPage {

    readonly content: readonly Professional[];

    readonly totalElements: number;

    readonly totalPages: number;

    readonly number: number;

    readonly size: number;

    readonly numberOfElements: number;

    readonly first: boolean;

    readonly last: boolean;

    readonly empty: boolean;
}
