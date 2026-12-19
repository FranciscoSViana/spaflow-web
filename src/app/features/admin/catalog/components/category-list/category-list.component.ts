import { businessRecordLabel } from '../../../../../shared/utils/business-record-number.util';

import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    OnInit,
    computed,
    effect,
    inject,
    signal
} from '@angular/core';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    finalize
} from 'rxjs';

import {
    ServiceCategory
} from '../../models/service-category.model';

import {
    ServiceCategoryService
} from '../../services/service-category.service';

import {
    resolveCatalogError
} from '../../utils/catalog-error.util';

import {
    TenantActionAuthorizationService
} from '../../../../../core/auth/services/tenant-action-authorization.service';

import {
    TENANT_PERMISSIONS
} from '../../../../../core/auth/constants/tenant-permissions.constants';

type CategoryStatusFilter =
    | 'ALL'
    | 'ACTIVE'
    | 'INACTIVE';

@Component({

    selector: 'app-category-list',

    standalone: false,
    providers: [TenantActionAuthorizationService],

    templateUrl: './category-list.component.html',

    styleUrl: './category-list.component.scss',

    changeDetection: ChangeDetectionStrategy.OnPush
})
export class CategoryListComponent implements OnInit {
    readonly recordLabel = businessRecordLabel;


    private readonly authorization =
        inject(TenantActionAuthorizationService);

    readonly canRead = computed(
        () => this.authorization.canRead(
            TENANT_PERMISSIONS.SERVICES_READ
        )
    );

    readonly canManage = computed(
        () => this.authorization.canManage(
            TENANT_PERMISSIONS.SERVICES_READ,
            TENANT_PERMISSIONS.SERVICES_MANAGE
        )
    );


    private readonly categoryService =
        inject(ServiceCategoryService);

    private readonly destroyRef =
        inject(DestroyRef);

    readonly categories =
        signal<readonly ServiceCategory[]>([]);

    readonly loading = signal(false);

    readonly mutating = signal(false);

    readonly error = signal<string | null>(null);

    readonly success = signal<string | null>(null);

    readonly search = signal('');

    readonly statusFilter =
        signal<CategoryStatusFilter>('ALL');

    readonly selectedCategory =
        signal<ServiceCategory | null>(null);

    readonly totalCategories = computed(
        () => this.categories().length
    );

    readonly activeCategories = computed(
        () => this.categories()
            .filter(category => category.active)
            .length
    );

    readonly inactiveCategories = computed(
        () => this.totalCategories()
            - this.activeCategories()
    );

    readonly filteredCategories = computed(() => {

        const search = this.search()
            .trim()
            .toLocaleLowerCase('pt-BR');

        const status = this.statusFilter();

        return this.categories().filter(category => {

            const matchesSearch = !search

                || category.name
                    .toLocaleLowerCase('pt-BR')
                    .includes(search)

                || (category.description ?? '')
                    .toLocaleLowerCase('pt-BR')
                    .includes(search);

            const matchesStatus = status === 'ALL'

                || (
                    status === 'ACTIVE'
                    && category.active
                )

                || (
                    status === 'INACTIVE'
                    && !category.active
                );

            return matchesSearch && matchesStatus;
        });
    });

    constructor() {
        // Discard an unconfirmed action when permission is no longer available.
        effect(() => {
            if (!this.canManage()) {
                this.selectedCategory.set(null);
            }
        });
    }

    ngOnInit(): void {

        this.load();
    }

    load(): void {

        if (!this.canRead()) {
            return;
        }

        if (this.loading() || this.mutating()) {
            return;
        }

        this.loading.set(true);
        this.error.set(null);
        this.categories.set([]);

        this.categoryService.list().pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => this.loading.set(false))

        ).subscribe({

            next: categories => {

                if (!this.canRead()) {
                    return;
                }

                this.categories.set(categories);
            },

            error: error => {

                if (!this.canRead()) {
                    return;
                }

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível carregar as categorias.'
                    )
                );
            }
        });
    }

    updateSearch(value: string): void {

        this.search.set(value);
    }

    updateStatus(value: string): void {

        if (
            value === 'ALL'
            || value === 'ACTIVE'
            || value === 'INACTIVE'
        ) {

            this.statusFilter.set(value);
        }
    }

    clearFilters(): void {

        this.search.set('');
        this.statusFilter.set('ALL');
    }

    requestStatusChange(
        category: ServiceCategory
    ): void {

        if (!this.canManage() || this.loading() || this.mutating()) {
            return;
        }

        this.selectedCategory.set(category);
    }

    cancelStatusChange(): void {

        if (!this.mutating()) {

            this.selectedCategory.set(null);
        }
    }

    confirmStatusChange(): void {

        if (!this.canManage()) {
            this.selectedCategory.set(null);
            return;
        }

        const category = this.selectedCategory();

        if (!category || this.loading() || this.mutating()) {
            return;
        }

        this.mutating.set(true);
        this.error.set(null);
        this.success.set(null);

        this.categoryService.changeStatus(

            category.id,

            {
                active: !category.active
            }

        ).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => this.mutating.set(false))

        ).subscribe({

            next: updated => {

                this.selectedCategory.set(null);
                if (!this.canRead()) {
                    return;
                }

                this.categories.update(categories =>

                    categories.map(item =>

                        item.id === updated.id
                            ? updated
                            : item
                    )
                );

                this.success.set(

                    updated.active

                        ? 'Categoria ativada com sucesso.'

                        : 'Categoria desativada com sucesso.'
                );
            },

            error: error => {

                this.selectedCategory.set(null);
                if (!this.canRead()) {
                    return;
                }

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível alterar a categoria.'
                    )
                );
            }
        });
    }
}
