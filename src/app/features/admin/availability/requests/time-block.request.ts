export interface TimeBlockRequest {

    readonly professionalId: string | null;

    readonly start: string;

    readonly end: string;

    readonly reason: string | null;
}
