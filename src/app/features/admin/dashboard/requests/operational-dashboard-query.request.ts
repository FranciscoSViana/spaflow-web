export const OPERATIONAL_DASHBOARD_MAX_DAYS = 366;

export interface OperationalDashboardQueryRequest {

    readonly from: string;

    readonly to: string;

    readonly professionalId?: string;

    readonly serviceId?: string;
}
