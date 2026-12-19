export interface ServiceCategory {

    readonly id: string;
    readonly recordNumber?: string;

    readonly name: string;

    readonly description: string | null;

    readonly active: boolean;

    readonly createdAt: string;

    readonly updatedAt: string;
}
