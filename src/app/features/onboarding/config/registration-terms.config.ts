import {
    LEGAL_RELEASE_V2
} from '../../legal/config/legal-documents.config';

export interface RegistrationTermsConfig {

    version: string;

    termsUrl: string | null;

    privacyUrl: string | null;
}

export const REGISTRATION_TERMS:
    Readonly<RegistrationTermsConfig> = {

    version: LEGAL_RELEASE_V2.version,

    termsUrl: LEGAL_RELEASE_V2.termsUrl,

    privacyUrl: LEGAL_RELEASE_V2.privacyUrl
};
