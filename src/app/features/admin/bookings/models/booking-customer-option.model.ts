export interface BookingCustomerOption {

    readonly id: string;
    readonly recordNumber?: string;

    readonly fullName: string;

    readonly phone: string;
}

export interface BookingCustomerOptionPage {

    readonly content: readonly BookingCustomerOption[];

    readonly number: number;

    readonly size: number;

    readonly totalElements: number;

    readonly totalPages: number;

    readonly first: boolean;

    readonly last: boolean;

    readonly empty: boolean;
}
