import { businessRecordLabel } from '../../../../../shared/utils/business-record-number.util';

import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS } from '../../../../../core/auth/constants/tenant-permissions.constants';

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
    FormBuilder
} from '@angular/forms';

import {
    ActivatedRoute
} from '@angular/router';

import {
    finalize,
    forkJoin
} from 'rxjs';

import {
    Professional
} from '../../models/professional.model';

import {
    ProfessionalServiceAssociation
} from '../../models/professional-service.model';

import {
    ProfessionalServiceRequest
} from '../../requests/professional-service.request';

import {
    ProfessionalService
} from '../../services/professional.service';

import {
    SpaService
} from '../../../catalog/models/spa-service.model';

import {
    SpaServiceService
} from '../../../catalog/services/spa-service.service';

import {
    professionalServiceIdValidator,
    professionalCustomPriceValidator,
    professionalCustomDurationValidator
} from '../../validators/professional-form.validator';

import {
    isCatalogUuid
} from '../../../catalog/validators/catalog-response.validator';

import {
    resolveCatalogError
} from '../../../catalog/utils/catalog-error.util';

@Component({
    selector: 'app-professional-services',
    standalone: false,
    providers: [TenantActionAuthorizationService],
    templateUrl: './professional-services.component.html',
    styleUrl: './professional-services.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProfessionalServicesComponent implements OnInit {
    readonly recordLabel = businessRecordLabel;


    private readonly authorization =
        inject(TenantActionAuthorizationService);

    readonly canRead = computed(() =>
        this.authorization.canRead(
            TENANT_PERMISSIONS.PROFESSIONALS_READ
        )
    );

    readonly canManage = computed(() =>
        this.authorization.canManage(
            TENANT_PERMISSIONS.PROFESSIONALS_READ,
            TENANT_PERMISSIONS.PROFESSIONALS_MANAGE
        )
    );

    readonly canManageSpecialties = computed(() =>
        this.authorization.canExecute([
            TENANT_PERMISSIONS.PROFESSIONALS_READ,
            TENANT_PERMISSIONS.PROFESSIONALS_MANAGE,
            TENANT_PERMISSIONS.SERVICES_READ
        ])
    );



    private readonly formBuilder =
        inject(FormBuilder);

    private readonly route =
        inject(ActivatedRoute);

    private readonly professionalService =
        inject(ProfessionalService);

    private readonly spaService =
        inject(SpaServiceService);

    private readonly destroyRef =
        inject(DestroyRef);

    readonly professional =
        signal<Professional | null>(null);

    readonly professionalId =
        signal<string | null>(null);

    readonly associations =
        signal<readonly ProfessionalServiceAssociation[]>([]);

    readonly services =
        signal<readonly SpaService[]>([]);

    readonly loading = signal(false);

    readonly loadingCatalog = signal(false);

    readonly saving = signal(false);

    readonly removing = signal(false);

    readonly ready = signal(false);

    readonly error = signal('');

    readonly success = signal('');

    readonly catalogError = signal('');

    readonly catalogPage = signal(0);

    readonly catalogTotalPages = signal(0);

    readonly selectedRemoval =
        signal<ProfessionalServiceAssociation | null>(null);

    readonly busy = computed(() =>

        this.loading()
        || this.loadingCatalog()
        || this.saving()
        || this.removing()
    );

    readonly availableServices = computed(() => {

        const assigned = new Set(
            this.associations().map(
                association =>
                    association.serviceId.toLowerCase()
            )
        );

        return this.services().filter(service =>

            service.status === 'ACTIVE'

            && !assigned.has(service.id.toLowerCase())
        );
    });

    readonly form = this.formBuilder.group({

        serviceId:
            this.formBuilder.nonNullable.control(
                '',
                professionalServiceIdValidator
            ),

        customPrice:
            this.formBuilder.control<number | null>(
                null,
                professionalCustomPriceValidator
            ),

        customDurationMinutes:
            this.formBuilder.control<number | null>(
                null,
                professionalCustomDurationValidator(
                    5,
                    480
                )
            )
    });

    constructor() {
        effect(() => {
            if (!this.canManageSpecialties()) {
                this.selectedRemoval.set(null);
            }
        });
    }

    ngOnInit(): void {

        const id =
            this.route.snapshot.paramMap.get('id');

        if (!isCatalogUuid(id)) {

            this.error.set(
                'Identificador de profissional inválido.'
            );

            return;
        }

        this.professionalId.set(id);

        this.load();
    }

    load(): void {

        if (!this.canManageSpecialties()) {
            return;
        }

        const id = this.professionalId();

        if (!id || this.busy()) {
            return;
        }

        this.loading.set(true);

        this.ready.set(false);

        this.error.set('');

        this.professional.set(null);

        this.associations.set([]);

        forkJoin({

            professional:
                this.professionalService.get(id),

            associations:
                this.professionalService.listServices(id)

        }).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => this.loading.set(false))

        ).subscribe({

            next: result => {

                if (!this.canManageSpecialties()) {
                    return;
                }

                this.professional.set(
                    result.professional
                );

                this.associations.set(
                    result.associations
                );

                this.ready.set(true);

                this.loadCatalog(0);
            },

            error: error => {

                if (!this.canManageSpecialties()) {
                    return;
                }

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível carregar as especialidades.'
                    )
                );
            }
        });
    }

    loadCatalog(page: number): void {

        if (!this.canManageSpecialties()) {
            return;
        }

        if (
            this.loadingCatalog()
            || this.saving()
            || this.removing()
            || page < 0
        ) {
            return;
        }

        this.loadingCatalog.set(true);

        this.catalogError.set('');

        this.services.set([]);

        this.form.controls.serviceId.reset('');

        this.spaService.list({

            page,

            size: 20,

            status: 'ACTIVE'

        }).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() =>
                this.loadingCatalog.set(false)
            )

        ).subscribe({

            next: result => {

                if (!this.canManageSpecialties()) {
                    return;
                }

                this.services.set(result.content);

                this.catalogPage.set(result.number);

                this.catalogTotalPages.set(
                    result.totalPages
                );
            },

            error: error => {

                if (!this.canManageSpecialties()) {
                    return;
                }

                this.catalogError.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível consultar o catálogo.'
                    )
                );
            }
        });
    }

    previousCatalogPage(): void {

        if (this.catalogPage() > 0 && !this.busy()) {

            this.loadCatalog(
                this.catalogPage() - 1
            );
        }
    }

    nextCatalogPage(): void {

        if (
            !this.busy()

            && this.catalogPage() + 1
            < this.catalogTotalPages()
        ) {

            this.loadCatalog(
                this.catalogPage() + 1
            );
        }
    }

    serviceName(serviceId: string): string {

        const service = this.services().find(item => item.id === serviceId);
        return service ? this.recordLabel(service.recordNumber, service.name) : 'Serviço indisponível';
    }

    assign(): void {

        if (!this.canManageSpecialties()) {
            return;
        }

        const id = this.professionalId();

        if (
            !id
            || !this.ready()
            || this.busy()
            || this.selectedRemoval()
        ) {
            return;
        }

        if (this.form.invalid) {

            this.form.markAllAsTouched();

            return;
        }

        const value = this.form.getRawValue();

        const service =
            this.availableServices().find(
                item => item.id === value.serviceId
            );

        if (!service) {

            this.error.set(
                'Selecione um serviço ativo e ainda não associado.'
            );

            return;
        }

        const request: ProfessionalServiceRequest = {

            serviceId: service.id,

            customPrice: value.customPrice,

            customDurationMinutes:
                value.customDurationMinutes
        };

        this.saving.set(true);

        this.error.set('');

        this.success.set('');

        this.form.disable();

        this.professionalService.assignService(
            id,
            request
        ).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => {

                this.saving.set(false);

                this.form.enable();
            })

        ).subscribe({

            next: association => {

                if (!this.canManageSpecialties()) {
                    return;
                }

                this.associations.update(items =>

                    Object.freeze([
                        ...items.filter(item =>
                            item.serviceId !== association.serviceId
                        ),
                        association
                    ])
                );

                this.form.reset({

                    serviceId: '',

                    customPrice: null,

                    customDurationMinutes: null
                });

                this.success.set(
                    'Especialidade associada com sucesso.'
                );
            },

            error: error => {

                if (!this.canManageSpecialties()) {
                    return;
                }

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível associar o serviço.'
                    )
                );
            }
        });
    }

    requestRemoval(
        association: ProfessionalServiceAssociation
    ): void {

        if (!this.canManageSpecialties()) {
            return;
        }

        if (this.busy()) {
            return;
        }

        const current =
            this.associations().find(
                item =>
                    item.serviceId === association.serviceId
            );

        if (!current) {
            return;
        }

        this.selectedRemoval.set(current);

        this.error.set('');

        this.success.set('');
    }

    cancelRemoval(): void {

        if (!this.removing()) {

            this.selectedRemoval.set(null);
        }
    }

    confirmRemoval(): void {

        if (!this.canManageSpecialties()) {
            this.selectedRemoval.set(null);
            return;
        }

        const id = this.professionalId();

        const association = this.selectedRemoval();

        if (
            !id
            || !association
            || this.busy()
        ) {
            return;
        }

        this.removing.set(true);

        this.error.set('');

        this.success.set('');

        this.professionalService.removeService(

            id,

            association.serviceId

        ).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => {

                this.removing.set(false);

                this.selectedRemoval.set(null);
            })

        ).subscribe({

            next: () => {

                if (!this.canManageSpecialties()) {
                    return;
                }

                this.associations.update(items =>

                    Object.freeze(
                        items.filter(item =>
                            item.serviceId !== association.serviceId
                        )
                    )
                );

                this.success.set(
                    'Especialidade removida com sucesso.'
                );
            },

            error: error => {

                if (!this.canManageSpecialties()) {
                    return;
                }

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível remover a especialidade.'
                    )
                );
            }
        });
    }
}
