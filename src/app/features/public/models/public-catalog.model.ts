export interface PublicTenant {
  readonly slug: string;
  readonly publicName: string;
  readonly logoUrl: string | null;
  readonly primaryColor: string | null;
  readonly secondaryColor: string | null;
  readonly timezone: string;
}

export interface PublicService {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly category: string | null;
  readonly durationMinutes: number;
  readonly price: number;
}

export interface PublicProfessional {
  readonly id: string;
  readonly fullName: string;
  readonly biography: string | null;
  readonly serviceId: string;
  readonly price: number;
  readonly durationMinutes: number;
}

export interface PublicSlot {
  readonly start: string;
  readonly end: string;
}
