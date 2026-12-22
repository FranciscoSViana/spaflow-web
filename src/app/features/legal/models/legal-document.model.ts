export interface LegalDocumentSection {

    readonly heading: string;

    readonly paragraphs: readonly string[];
}

export interface LegalDocument {

    readonly type: 'TERMS' | 'PRIVACY';

    readonly version: string;

    readonly title: string;

    readonly introduction: string;

    readonly sections: readonly LegalDocumentSection[];
}

export interface LegalReleaseConfig {

    readonly version: string;

    readonly responsibleName: string;

    readonly contactEmail: string;

    readonly termsUrl: string;

    readonly privacyUrl: string;
}
