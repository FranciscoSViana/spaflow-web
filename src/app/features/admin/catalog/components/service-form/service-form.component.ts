import { businessRecordLabel } from '../../../../../shared/utils/business-record-number.util';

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
    finalize,
    forkJoin,
    of
} from 'rxjs';

import {
    ServiceCategory
} from '../../models/service-category.model';

import {
    SpaServiceRequest
} from '../../requests/spa-service.request';

import {
    SpaServiceService
} from '../../services/spa-service.service';

import {
    ServiceCategoryService
} from '../../services/service-category.service';

import {
    catalogIntegerValidator,
    catalogNotBlankValidator,
    catalogPriceValidator,
    catalogUuidValidator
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

    selector: 'app-service-form',

    standalone: false,
    providers: [TenantActionAuthorizationService],

    templateUrl: './service-form.component.html',

    styleUrl: './service-form.component.scss',

    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ServiceFormComponent implements OnInit {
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


    private readonly formBuilder = inject(FormBuilder);

    private readonly route = inject(ActivatedRoute);

    private readonly router = inject(Router);

    private readonly serviceApi =
        inject(SpaServiceService);

    private readonly categoryApi =
        inject(ServiceCategoryService);

    private readonly destroyRef = inject(DestroyRef);

    readonly serviceId = signal<string | null>(null);

    readonly categories =
        signal<readonly ServiceCategory[]>([]);

    readonly activeCategories = computed(
        () => this.categories().filter(category => category.active)
    );

    readonly loading = signal(false);

    readonly saving = signal(false);

    readonly ready = signal(false);

    readonly error = signal<string | null>(null);

    readonly editing = computed(
        () => this.serviceId() !== null
    );

    readonly form = this.formBuilder.nonNullable.group({

        categoryId: [
            '',
            [
                Validators.required,
                catalogUuidValidator
            ]
        ],

        name: [
            '',
            [
                Validators.required,
                Validators.maxLength(150),
                catalogNotBlankValidator
            ]
        ],

        description: [''],

        durationMinutes: [
            60,
            [
                Validators.required,
                catalogIntegerValidator(1)
            ]
        ],

        bufferBeforeMinutes: [
            0,
            [
                Validators.required,
                catalogIntegerValidator(0)
            ]
        ],

        bufferAfterMinutes: [
            0,
            [
                Validators.required,
                catalogIntegerValidator(0)
            ]
        ],

        price: [
            0,
            [
                Validators.required,
                catalogPriceValidator
            ]
        ]
    });

    ngOnInit(): void {

        const id = this.route.snapshot.paramMap.get('id');

        if (id !== null && !isCatalogUuid(id)) {

            this.error.set('Identificador de serviço inválido.');
            return;
        }

        this.serviceId.set(id);

        this.load();
    }

    load(): void {

        if (!this.canManage()) {
            return;
        }

        if (this.loading() || this.saving()) {
            return;
        }

        this.loading.set(true);
        this.ready.set(false);
        this.error.set(null);

        const id = this.serviceId();

        forkJoin({

            categories: this.categoryApi.list(),

            service: id

                ? this.serviceApi.get(id)

                : of(null)

        }).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => this.loading.set(false))

        ).subscribe({

            next: ({ categories, service }) => {

                if (!this.canManage()) {
                    return;
                }

                this.categories.set(categories);

                if (service) {

                    this.form.reset({

                        categoryId: service.categoryId,

                        name: service.name,

                        description: service.description ?? '',

                        durationMinutes: service.durationMinutes,

                        bufferBeforeMinutes:
                            service.bufferBeforeMinutes,

                        bufferAfterMinutes:
                            service.bufferAfterMinutes,

                        price: service.price
                    });

                } else if (this.activeCategories().length === 1) {

                    this.form.controls.categoryId.setValue(

                        this.activeCategories()[0].id
                    );
                }

                this.ready.set(true);
            },

            error: error => {

                if (!this.canManage()) {
                    return;
                }

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível carregar os dados do serviço.'
                    )
                );
            }
        });
    }

    totalDuration(): number {

        const value = this.form.getRawValue();

        return (

            Number(value.durationMinutes || 0)

            + Number(value.bufferBeforeMinutes || 0)

            + Number(value.bufferAfterMinutes || 0)
        );
    }

    save(): void {

        if (!this.canManage()) {
            return;
        }

        if (
            !this.ready()
            || this.loading()
            || this.saving()
        ) {

            return;
        }

        if (this.form.invalid) {

            this.form.markAllAsTouched();
            return;
        }

        const value = this.form.getRawValue();

        const categoryExists = this.activeCategories().some(

            category => category.id === value.categoryId
        );

        if (!categoryExists) {

            this.error.set(
                'Selecione uma categoria ativa.'
            );

            return;
        }

        const request: SpaServiceRequest = {

            categoryId: value.categoryId,

            name: value.name.trim(),

            description: value.description.trim() || null,

            durationMinutes: value.durationMinutes,

            bufferBeforeMinutes: value.bufferBeforeMinutes,

            bufferAfterMinutes: value.bufferAfterMinutes,

            price: value.price
        };

        const id = this.serviceId();

        const operation = id

            ? this.serviceApi.update(id, request)

            : this.serviceApi.create(request);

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
                    '/admin/catalog/services'
                ]);
            },

            error: error => {

                if (!this.canManage()) {
                    return;
                }

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível salvar o serviço.'
                    )
                );
            }
        });
    }

    cancel(): void {

        if (!this.saving()) {

            void this.router.navigate([
                '/admin/catalog/services'
            ]);
        }
    }
}
