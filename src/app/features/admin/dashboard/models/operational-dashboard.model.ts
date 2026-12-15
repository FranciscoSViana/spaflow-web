export interface OperationalBookingIndicators {

    readonly total: number;

    readonly pendingConfirmation: number;

    readonly confirmed: number;

    readonly completed: number;

    readonly cancelled: number;

    readonly noShow: number;

    readonly expired: number;

    readonly upcoming: number;

    readonly completionRate: number;

    readonly cancellationRate: number;

    readonly noShowRate: number;

    readonly expirationRate: number;
}

export interface OperationalDashboard {

    readonly from: string;

    readonly to: string;

    readonly timezone: string;

    readonly generatedAt: string;

    readonly professionalId: string | null;

    readonly serviceId: string | null;

    readonly bookings: OperationalBookingIndicators;
}
