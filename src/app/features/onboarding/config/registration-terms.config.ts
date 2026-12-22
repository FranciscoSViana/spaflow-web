export interface RegistrationTermsConfig {
    version: string;
    termsUrl: string | null;
    privacyUrl: string | null;
}

export const REGISTRATION_TERMS:
    Readonly<RegistrationTermsConfig> = {

    version: 'v1',

    termsUrl: null,

    privacyUrl: null
};
