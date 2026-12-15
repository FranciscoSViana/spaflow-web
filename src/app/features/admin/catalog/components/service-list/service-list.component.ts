import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    OnInit,
    computed,
    inject,
    signal
} from '@angular/core';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    EMPTY,
    Subject,
    catchError,
    finalize,
    switchMap
} from 'rxjs';

import {
    SpaService
} from '../../models/spa-service.model';

import {
    ServiceCategory
} from '../../models/service-category.model';

import {
    CatalogPage
} from '../../models/catalog-page.model';

import {
    ServiceStatus,
    isServiceStatus
} from '../../models/service-status.model';

import {
    SpaServiceQueryRequest
} from '../../requests/spa-service-query.request';

import {
    SpaServiceService
} from '../../services/spa-service.service';

import {
    ServiceCategoryService
} from '../../services/service-category.service';

import {
    resolveCatalogError
} from '../../utils/catalog-error.util';

interface ServiceMutation {

    readonly service: SpaService;

    readonly type: 'STATUS' | 'VISIBILITY';
}

@Component({

    selector: 'app-service-list',

    standalone: false,

    templateUrl: './service-list.component.html',

    styleUrl: './service-list.component.scss',

    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ServiceListComponent implements OnInit {

    private readonly serviceApi =
        inject(SpaServiceService);

    private readonly categoryApi =
        inject(ServiceCategoryService);

    private readonly destroyRef = inject(DestroyRef);

    private readonly queries =
        new Subject<SpaServiceQueryRequest>();

    readonly result =
        signal<CatalogPage<SpaService> | null>(null);

    readonly categories =
        signal<readonly ServiceCategory[]>([]);

    readonly loading = signal(false);

    readonly mutating = signal(false);

    readonly error = signal<string | null>(null);

    readonly categoryError = signal<string | null>(null);

    readonly success = signal<string | null>(null);

    readonly search = signal('');

    readonly categoryId = signal('');

    readonly status = signal<ServiceStatus | ''>('');

    readonly page = signal(0);

    readonly size = signal(20);

    readonly selectedMutation =
        signal<ServiceMutation | null>(null);

    readonly services = computed(
        () => this.result()?.content ?? []
    );

    readonly categoryNames = computed(() =>

        new Map(

            this.categories().map(category => [

                category.id,

                category.name
            ])
        )
    );

    readonly totalElements = computed(
        () => this.result()?.totalElements ?? 0
    );

    readonly totalPages = computed(
        () => this.result()?.totalPages ?? 0
    );

    ngOnInit(): void {

        this.queries.pipe(

            switchMap(query => {

                this.loading.set(true);
                this.error.set(null);
                this.result.set(null);

                return this.serviceApi.list(query).pipe(

                    catchError(error => {

                        this.error.set(
                            resolveCatalogError(
                                error,
                                'Não foi possível carregar os serviços.'
                            )
                        );

                        return EMPTY;
                    }),

                    finalize(() => this.loading.set(false))
                );
            }),

            takeUntilDestroyed(this.destroyRef)

        ).subscribe(result => {

            this.result.set(result);
            this.page.set(result.number);
        });

        this.loadCategories();

        this.load();
    }

    private loadCategories(): void {

        this.categoryError.set(null);

        this.categoryApi.list().pipe(

            takeUntilDestroyed(this.destroyRef)

        ).subscribe({

            next: categories => {

                this.categories.set(categories);
            },

            error: error => {

                this.categoryError.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível carregar as categorias.'
                    )
                );
            }
        });
    }

    load(): void {

        if (this.mutating()) {
            return;
        }

        const search = this.search().trim();

        const categoryId = this.categoryId();

        const status = this.status();

        const query: SpaServiceQueryRequest = {

            page: this.page(),

            size: this.size(),

            ...(search ? { search } : {}),

            ...(categoryId ? { categoryId } : {}),

            ...(status ? { status } : {})
        };

        this.queries.next(query);
    }

    applyFilters(): void {

        this.page.set(0);
        this.load();
    }

    clearFilters(): void {

        this.search.set('');
        this.categoryId.set('');
        this.status.set('');

        this.applyFilters();
    }

    updateStatus(value: string): void {

        if (value === '' || isServiceStatus(value)) {

            this.status.set(value);
        }
    }

    previousPage(): void {

        if (this.page() > 0 && !this.loading()) {

            this.page.update(value => value - 1);

            this.load();
        }
    }

    nextPage(): void {

        if (
            this.page() + 1 < this.totalPages()
            && !this.loading()
        ) {

            this.page.update(value => value + 1);

            this.load();
        }
    }

    categoryName(id: string): string {

        return this.categoryNames().get(id)
            ?? 'Categoria não disponível';
    }

    requestMutation(
        service: SpaService,
        type: ServiceMutation['type']
    ): void {

        if (this.loading() || this.mutating()) {
            return;
        }

        this.selectedMutation.set({

            service,

            type
        });
    }

    cancelMutation(): void {

        if (!this.mutating()) {

            this.selectedMutation.set(null);
        }
    }

    confirmMutation(): void {

        const mutation = this.selectedMutation();

        if (!mutation || this.mutating()) {
            return;
        }

        const service = mutation.service;

        const operation = mutation.type === 'STATUS'

            ? this.serviceApi.changeStatus(

                service.id,

                {
                    status: service.status === 'ACTIVE'
                        ? 'INACTIVE'
                        : 'ACTIVE'
                }
            )

            : this.serviceApi.changeVisibility(

                service.id,

                {
                    publicVisible: !service.publicVisible
                }
            );

        this.mutating.set(true);
        this.error.set(null);
        this.success.set(null);

        operation.pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => this.mutating.set(false))

        ).subscribe({

            next: () => {

                this.selectedMutation.set(null);

                this.success.set(
                    'Serviço atualizado com sucesso.'
                );

                this.mutating.set(false);

                this.page.set(0);

                this.load();
            },

            error: error => {

                this.selectedMutation.set(null);

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível atualizar o serviço.'
                    )
                );
            }
        });
    }
}
