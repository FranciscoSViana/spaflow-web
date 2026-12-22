export interface RegistrationAddress {

    postalCode: string | null;

    addressLine: string | null;

    addressNumber: string | null;

    addressComplement: string | null;

    neighborhood: string | null;

    city: string | null;

    state: string | null;
}

export interface RegistrationCompany {

    cnpj: string;

    legalName: string;

    tradeName: string | null;

    cnaeCode: string | null;

    cadastralStatus: string | null;

    registeredAddress: RegistrationAddress;
}

export type RegistrationApplicantType =
    | 'INDIVIDUAL'
    | 'LEGAL_ENTITY';

export interface RegistrationApplicant {

    type: RegistrationApplicantType;

    cnpj: string | null;

    legalName: string | null;

    tradeName: string | null;

    cnaeCode: string | null;
}

export const REGISTRATION_APPLICANT_LABELS:
    Readonly<Record<RegistrationApplicantType, string>> = {

    INDIVIDUAL: 'Pessoa física',

    LEGAL_ENTITY: 'Pessoa jurídica / MEI'
};
