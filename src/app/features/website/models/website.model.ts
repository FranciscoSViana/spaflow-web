export type EstablishmentSegment =
    | 'SPA'
    | 'AESTHETIC_CLINIC'
    | 'WELLNESS_CENTER'
    | 'MASSAGE_THERAPY'
    | 'BEAUTY_SALON'
    | 'BARBERSHOP'
    | 'INDEPENDENT_PROFESSIONAL'
    | 'OTHER';

export const ESTABLISHMENT_SEGMENTS: ReadonlyArray<{
    value: EstablishmentSegment;
    label: string;
}> = [
        { value: 'SPA', label: 'Spa' },
        { value: 'AESTHETIC_CLINIC', label: 'Clínica de estética' },
        { value: 'WELLNESS_CENTER', label: 'Centro de bem-estar' },
        { value: 'MASSAGE_THERAPY', label: 'Massoterapia' },
        { value: 'BEAUTY_SALON', label: 'Salão de beleza' },
        { value: 'BARBERSHOP', label: 'Barbearia' },
        {
            value: 'INDEPENDENT_PROFESSIONAL',
            label: 'Profissional independente'
        },
        { value: 'OTHER', label: 'Outros' }
    ];

export type WebsiteFontFamily =
    | 'SANS'
    | 'SERIF'
    | 'MONOSPACE';

export type WebsiteHeroAction =
    | 'NONE'
    | 'REGISTER'
    | 'DIRECTORY'
    | 'BOOK'
    | 'CONTACT';

export type WebsiteSectionType =
    | 'ABOUT'
    | 'FEATURES'
    | 'SERVICES'
    | 'PROFESSIONALS'
    | 'GALLERY'
    | 'FAQ'
    | 'CONTACT'
    | 'ESTABLISHMENTS'
    | 'CTA';

export interface WebsiteTheme {
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    surfaceColor: string;
    textColor: string;
    headingFont: WebsiteFontFamily;
    bodyFont: WebsiteFontFamily;
    borderRadius: number;
}

export interface WebsiteHero {
    title: string;
    subtitle: string | null;
    imageUrl: string | null;
    buttonLabel: string | null;
    action: WebsiteHeroAction;
}

export interface WebsiteContact {
    email: string | null;
    whatsappPhone: string | null;
}

export interface WebsiteContentCard {
    title: string;
    body: string | null;
    imageUrl: string | null;
}

export interface WebsiteSection {
    type: WebsiteSectionType;
    heading: string;
    body: string | null;
    enabled: boolean;
    cards: WebsiteContentCard[];
}

export interface WebsiteContent {
    name: string;
    tagline: string | null;
    description: string | null;
    logoUrl: string | null;
    theme: WebsiteTheme;
    hero: WebsiteHero;
    contact: WebsiteContact;
    city: string | null;
    state: string | null;
    segment: EstablishmentSegment | null;
    listed: boolean;
    sections: WebsiteSection[];
}

export interface PublicWebsite {
    slug: string | null;
    version: number;
    publishedAt: string;
    bookingEnabled: boolean;
    content: WebsiteContent;
}

export interface WebsiteDirectoryItem {
    slug: string;
    name: string;
    tagline: string | null;
    logoUrl: string | null;
    imageUrl: string | null;
    city: string | null;
    state: string | null;
    segment: EstablishmentSegment;
    bookingEnabled: boolean;
}

export interface WebsiteDirectoryPage {
    content: WebsiteDirectoryItem[];
    page: number;
    size: number;
    hasNext: boolean;
}

export interface WebsiteDirectoryFilter {
    search: string;
    segment: EstablishmentSegment | null;
    page: number;
    size: number;
}

export interface WebsiteEditorState {
    siteKey: string;
    revision: number;
    draftVersion: number | null;
    publishedVersion: number | null;
    publishedAt: string | null;
    content: WebsiteContent;
}

export interface WebsiteVersion {
    version: number;
    createdByUserId: string | null;
    createdAt: string;
}

export interface WebsiteVersionDetail extends WebsiteVersion {
    content: WebsiteContent;
}

export interface SaveWebsiteDraftRequest {
    expectedRevision: number;
    content: WebsiteContent;
}

export interface WebsitePublicationRequest {
    expectedRevision: number;
}

export interface RestoreWebsiteVersionRequest {
    expectedRevision: number;
    sourceVersion: number;
}
