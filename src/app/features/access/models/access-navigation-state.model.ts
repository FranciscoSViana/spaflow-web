export interface AccessNavigationState {

    readonly executing: () => boolean;

    readonly confirmation: () => unknown;
}
