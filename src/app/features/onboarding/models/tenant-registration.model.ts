import {
    EstablishmentSegment
} from '../../website/models/website.model';

import {
    RegistrationApplicant
} from './registration-lookup.model';

export type TenantRegistrationStatus =
    | 'PENDING_EMAIL_VERIFICATION'
    | 'PENDING_REVIEW'
    | 'APPROVED'
    | 'REJECTED'
    | 'CANCELLED';

export interface TenantRegistrationRequest {

    establishmentName: string;

    requestedSlug: string;

    segment: EstablishmentSegment;

    ownerFullName: string;

    ownerEmail: string;

    phone: string;

    commercialPhone: string | null;

    postalCode: string | null;

    city: string | null;

    state: string | null;

    addressLine: string | null;

    addressNumber: string | null;

    addressComplement: string | null;

    neighborhood: string | null;

    description: string | null;

    websiteUrl: string | null;

    instagramUrl: string | null;

    timezone: string;

    termsVersion: string;

    termsAccepted: boolean;

    applicant?: RegistrationApplicant | null;
}

export interface RegistrationAvailability {

    open: boolean;

    termsVersion: string;
}

export interface TenantRegistrationResponse {

    registrationId: string;
}

export interface VerifyRegistrationEmailRequest {

    token: string;
}

export interface ResendRegistrationVerificationRequest {

    registrationId: string;

    ownerEmail: string;
}

export interface ActivateTenantOwnerRequest {

    registrationId: string;

    token: string;

    password: string;
}

export interface RejectTenantRegistrationRequest {

    reason: string;
}

export interface TenantRegistration {

    id: string;

    establishmentName: string;

    requestedSlug: string;

    segment: EstablishmentSegment;

    ownerFullName: string;

    ownerEmail: string;

    phone: string;

    commercialPhone: string | null;

    city: string | null;

    state: string | null;

    description: string | null;

    websiteUrl: string | null;

    instagramUrl: string | null;

    timezone: string;

    status: TenantRegistrationStatus;

    createdAt: string;

    emailVerifiedAt: string | null;

    reviewedByUserId: string | null;

    reviewedAt: string | null;

    rejectionReason: string | null;

    approvedTenantId: string | null;

    invitationDeliveryStatus: string | null;

    invitationExpiresAt: string | null;

    ownerActivatedAt: string | null;

    postalCode?: string | null;

    addressLine?: string | null;

    addressNumber?: string | null;

    addressComplement?: string | null;

    neighborhood?: string | null;

    applicant?: RegistrationApplicant | null;
}

export interface TenantRegistrationPage {

    content: TenantRegistration[];

    page: number;

    size: number;

    totalElements: number;
}

export const REGISTRATION_STATUS_LABELS:
    Readonly<Record<TenantRegistrationStatus, string>> = {

    PENDING_EMAIL_VERIFICATION: 'Aguardando verificação de e-mail',

    PENDING_REVIEW: 'Aguardando análise',

    APPROVED: 'Aprovado',

    REJECTED: 'Recusado',

    CANCELLED: 'Cancelado'
};
