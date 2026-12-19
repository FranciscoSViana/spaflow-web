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
    finalize
} from 'rxjs';

import {
    Professional
} from '../../models/professional.model';

import {
    ProfessionalPage
} from '../../models/professional-page.model';

import {
    ProfessionalService
} from '../../services/professional.service';

import {
    resolveCatalogError
} from '../../../catalog/utils/catalog-error.util';

type MutationType =
    | 'STATUS'
    | 'VISIBILITY';

interface ProfessionalMutation {

    readonly professional: Professional;

    readonly type: MutationType;
}

@Component({
    selector: 'app-professional-list',
    standalone: false,
    providers: [TenantActionAuthorizationService],
    templateUrl: './professional-list.component.html',
    styleUrl: './professional-list.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProfessionalListComponent implements OnInit {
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



    private readonly service =
        inject(ProfessionalService);

    private readonly destroyRef =
        inject(DestroyRef);

    readonly result =
        signal<ProfessionalPage | null>(null);

    readonly loading = signal(false);

    readonly mutating = signal(false);

    readonly error = signal('');

    readonly success = signal('');

    readonly search = signal('');

    readonly statusFilter =
        signal<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

    readonly page = signal(0);

    readonly size = signal(20);

    readonly selectedMutation =
        signal<ProfessionalMutation | null>(null);

    readonly professionals = computed(() =>
        this.result()?.content ?? []
    );

    readonly filteredProfessionals = computed(() => {

        const search =
            this.search().trim().toLowerCase();

        const status =
            this.statusFilter();

        return this.professionals().filter(item => {

            const matchesSearch =
                !search
                || [
                    item.fullName,
                    item.email ?? '',
                    item.phone ?? ''
                ].some(value =>
                    value.toLowerCase().includes(search)
                );

            const matchesStatus =
                status === 'ALL'
                || item.status === status;

            return matchesSearch && matchesStatus;
        });
    });

    readonly totalElements = computed(() =>
        this.result()?.totalElements ?? 0
    );

    readonly totalPages = computed(() =>
        this.result()?.totalPages ?? 0
    );

    constructor() {
        effect(() => {
            if (!this.canManage()) {
                this.selectedMutation.set(null);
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

        this.error.set('');

        this.selectedMutation.set(null);

        this.result.set(null);

        this.service.list({

            page: this.page(),

            size: this.size()

        }).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => this.loading.set(false))

        ).subscribe({

            next: response => {

                if (!this.canRead()) {
                    return;
                }

                this.result.set(response);
            },

            error: error => {

                if (!this.canRead()) {
                    return;
                }

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível carregar os profissionais.'
                    )
                );
            }
        });
    }

    updateSearch(value: string): void {

        this.search.set(value);
    }

    updateStatus(value: string): void {

        this.statusFilter.set(

            value === 'ACTIVE'
                || value === 'INACTIVE'

                ? value

                : 'ALL'
        );
    }

    clearFilters(): void {

        this.search.set('');

        this.statusFilter.set('ALL');
    }

    previousPage(): void {

        if (!this.canRead()) {
            return;
        }

        if (
            this.loading()
            || this.mutating()
            || this.page() === 0
        ) {
            return;
        }

        this.page.update(value => value - 1);

        this.load();
    }

    nextPage(): void {

        if (!this.canRead()) {
            return;
        }

        if (
            this.loading()
            || this.mutating()
            || this.page() + 1 >= this.totalPages()
        ) {
            return;
        }

        this.page.update(value => value + 1);

        this.load();
    }

    requestMutation(
        professional: Professional,
        type: MutationType
    ): void {

        if (!this.canManage()) {
            return;
        }

        if (this.loading() || this.mutating()) {
            return;
        }

        const current = this.professionals().find(
            item => item.id === professional.id
        );

        if (!current) {
            return;
        }

        this.error.set('');

        this.success.set('');

        this.selectedMutation.set({

            professional: current,

            type
        });
    }

    cancelMutation(): void {

        if (!this.mutating()) {

            this.selectedMutation.set(null);
        }
    }

    confirmMutation(): void {

        if (!this.canManage()) {
            this.selectedMutation.set(null);
            return;
        }

        const mutation =
            this.selectedMutation();

        if (
            !mutation
            || this.loading()
            || this.mutating()
        ) {
            return;
        }

        const professional =
            mutation.professional;

        this.mutating.set(true);

        this.error.set('');

        this.success.set('');

        const operation =
            mutation.type === 'STATUS'

                ? this.service.changeStatus(
                    professional.id,
                    {
                        status:
                            professional.status === 'ACTIVE'
                                ? 'INACTIVE'
                                : 'ACTIVE'
                    }
                )

                : this.service.changeVisibility(
                    professional.id,
                    {
                        publicVisible:
                            !professional.publicVisible
                    }
                );

        operation.pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => {

                this.mutating.set(false);

                this.selectedMutation.set(null);
            })

        ).subscribe({

            next: updated => {

                if (!this.canRead()) {
                    return;
                }

                this.result.update(current => {

                    if (!current) {
                        return null;
                    }

                    return Object.freeze({

                        ...current,

                        content: Object.freeze(
                            current.content.map(item =>
                                item.id === updated.id
                                    ? updated
                                    : item
                            )
                        )
                    });
                });

                this.success.set(
                    'Profissional atualizado com sucesso.'
                );
            },

            error: error => {

                if (!this.canRead()) {
                    return;
                }

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível atualizar o profissional.'
                    )
                );
            }
        });
    }
}
