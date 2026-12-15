export interface UpdateTimeBlockRequest {

    readonly start: string;

    readonly end: string;

    readonly reason: string | null;
}
