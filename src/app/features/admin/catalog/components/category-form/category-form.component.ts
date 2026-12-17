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
    FormBuilder,
    Validators
} from '@angular/forms';

import {
    ActivatedRoute,
    Router
} from '@angular/router';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    finalize
} from 'rxjs';

import {
    ServiceCategoryService
} from '../../services/service-category.service';

import {
    ServiceCategoryRequest
} from '../../requests/service-category.request';

import {
    catalogNotBlankValidator
} from '../../validators/catalog-form.validator';

import {
    isCatalogUuid
} from '../../validators/catalog-response.validator';

import {
    resolveCatalogError
} from '../../utils/catalog-error.util';

import {
    TenantActionAuthorizationService
} from '../../../../../core/auth/services/tenant-action-authorization.service';

import {
    TENANT_PERMISSIONS
} from '../../../../../core/auth/constants/tenant-permissions.constants';

@Component({

    selector: 'app-category-form',

    standalone: false,
    providers: [TenantActionAuthorizationService],

    templateUrl: './category-form.component.html',

    styleUrl: './category-form.component.scss',

    changeDetection: ChangeDetectionStrategy.OnPush
})
export class CategoryFormComponent implements OnInit {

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


    private readonly formBuilder = inject(FormBuilder);

    private readonly route = inject(ActivatedRoute);

    private readonly router = inject(Router);

    private readonly categoryService =
        inject(ServiceCategoryService);

    private readonly destroyRef = inject(DestroyRef);

    readonly categoryId = signal<string | null>(null);

    readonly loading = signal(false);

    readonly saving = signal(false);

    readonly ready = signal(false);

    readonly error = signal<string | null>(null);

    readonly editing = computed(
        () => this.categoryId() !== null
    );

    readonly form = this.formBuilder.nonNullable.group({

        name: [

            '',

            [
                Validators.required,
                Validators.maxLength(100),
                catalogNotBlankValidator
            ]
        ],

        description: [
            '',
            [Validators.maxLength(500)]
        ]
    });

    ngOnInit(): void {

        const id = this.route.snapshot.paramMap.get('id');

        if (id === null) {

            this.ready.set(this.canManage());
            return;
        }

        if (!isCatalogUuid(id)) {

            this.error.set('Identificador de categoria inválido.');
            return;
        }

        this.categoryId.set(id);

        this.load(id);
    }

    private load(id: string): void {

        if (!this.canManage()) {
            return;
        }

        this.loading.set(true);
        this.ready.set(false);
        this.error.set(null);

        this.categoryService.get(id).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => this.loading.set(false))

        ).subscribe({

            next: category => {

                if (!this.canManage()) {
                    return;
                }

                this.form.reset({

                    name: category.name,

                    description: category.description ?? ''
                });

                this.ready.set(true);
            },

            error: error => {

                if (!this.canManage()) {
                    return;
                }

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível carregar a categoria.'
                    )
                );
            }
        });
    }

    save(): void {

        if (!this.canManage()) {
            return;
        }

        if (
            this.saving()
            || this.loading()
            || !this.ready()
        ) {

            return;
        }

        if (this.form.invalid) {

            this.form.markAllAsTouched();
            return;
        }

        const value = this.form.getRawValue();

        const request: ServiceCategoryRequest = {

            name: value.name.trim(),

            description: value.description.trim() || null
        };

        const id = this.categoryId();

        const operation = id

            ? this.categoryService.update(id, request)

            : this.categoryService.create(request);

        this.saving.set(true);
        this.error.set(null);
        this.form.disable();

        operation.pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => {

                this.saving.set(false);
                this.form.enable();
            })

        ).subscribe({

            next: () => {

                if (!this.canManage()) {
                    return;
                }

                this.form.markAsPristine();

                void this.router.navigate([
                    '/admin/catalog/categories'
                ]);
            },

            error: error => {

                if (!this.canManage()) {
                    return;
                }

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível salvar a categoria.'
                    )
                );
            }
        });
    }

    cancel(): void {

        if (!this.saving()) {

            void this.router.navigate([
                '/admin/catalog/categories'
            ]);
        }
    }
}
