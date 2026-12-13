import {
    TenantAccessContext
} from '../../models/access-context.model';

export interface TenantAccessSessionSnapshot {

    readonly context: TenantAccessContext;

    readonly userId: string;

    readonly generation: number;
}
