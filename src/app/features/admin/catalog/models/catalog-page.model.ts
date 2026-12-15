export interface CatalogPage<T> {

    readonly content: readonly T[];

    readonly totalElements: number;

    readonly totalPages: number;

    readonly number: number;

    readonly size: number;

    readonly numberOfElements: number;

    readonly first: boolean;

    readonly last: boolean;

    readonly empty: boolean;
}
