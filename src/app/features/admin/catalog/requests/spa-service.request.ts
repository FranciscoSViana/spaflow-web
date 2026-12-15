export interface SpaServiceRequest {

    readonly categoryId: string;

    readonly name: string;

    readonly description: string | null;

    readonly durationMinutes: number;

    readonly bufferBeforeMinutes: number;

    readonly bufferAfterMinutes: number;

    readonly price: number;
}
