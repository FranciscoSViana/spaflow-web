/** Authorized display projection; UUIDs remain in the owning resource contract. */
export interface RecordIdentity {
    readonly recordNumber: string | null;
    readonly name: string;
}
