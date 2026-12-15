export interface AvailableSlotsQueryRequest {

    readonly professionalId: string;

    readonly date: string;

    readonly durationMinutes: number;

    readonly bufferBeforeMinutes?: number;

    readonly bufferAfterMinutes?: number;

    readonly stepMinutes?: number;
}
