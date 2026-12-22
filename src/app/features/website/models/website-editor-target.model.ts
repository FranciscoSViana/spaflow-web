export type WebsiteEditorTarget =

    | {
        readonly context: 'PLATFORM';
        readonly siteKey: 'platform';
    }

    | {
        readonly context: 'TENANT';
        readonly siteKey: string;
    };

export interface WebsiteEditorSession {

    readonly target: WebsiteEditorTarget;

    readonly userId: string;

    readonly generation: number;
}
