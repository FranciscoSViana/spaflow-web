export interface ProfessionalServiceAssociation {

    readonly professionalId: string;

    readonly serviceId: string;

    readonly customPrice: number | null;

    readonly customDurationMinutes: number | null;
}
