export interface BookingServiceConfiguration {

    readonly professionalId: string;

    readonly serviceId: string;

    readonly serviceName: string;

    readonly durationMinutes: number;

    readonly bufferBeforeMinutes: number;

    readonly bufferAfterMinutes: number;

    readonly occupiedMinutes: number;

    readonly price: number;

    readonly customPriceApplied: boolean;

    readonly customDurationApplied: boolean;
}
