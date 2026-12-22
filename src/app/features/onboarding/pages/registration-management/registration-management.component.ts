import {
    Component,
    DestroyRef,
    OnInit,
    inject,
    signal
} from '@angular/core';

import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    FormControl,
    Validators
} from '@angular/forms';

import {
    Observable,
    finalize
} from 'rxjs';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    TenantRegistration,
    TenantRegistrationPage,
    TenantRegistrationStatus,
    REGISTRATION_STATUS_LABELS
} from '../../models/tenant-registration.model';

import {
    TenantRegistrationService
} from '../../services/tenant-registration.service';

type ManagementAction =
    | 'APPROVE'
    | 'REJECT'
    | 'RESEND';

@Component({

    selector: 'app-registration-management',

    standalone: false,

    templateUrl: './registration-management.component.html',

    styleUrl: './registration-management.component.scss'
})
export class RegistrationManagementComponent implements OnInit {

    private readonly service =
        inject(TenantRegistrationService);

    private readonly destroyRef =
        inject(DestroyRef);

    readonly statuses = Object.entries(
        REGISTRATION_STATUS_LABELS
    ).map(([value, label]) => ({
        value: value as TenantRegistrationStatus,
        label
    }));

    readonly statusLabels = REGISTRATION_STATUS_LABELS;

    readonly status = signal<TenantRegistrationStatus>(
        'PENDING_REVIEW'
    );

    readonly result =
        signal<TenantRegistrationPage | null>(null);

    readonly selected =
        signal<TenantRegistration | null>(null);

    readonly loading = signal(false);

    readonly detailLoading = signal(false);

    readonly actionLoading = signal(false);

    readonly pendingAction =
        signal<ManagementAction | null>(null);

    readonly errorMessage = signal('');

    readonly successMessage = signal('');

    readonly rejectionReason =
        new FormControl('', {

            nonNullable: true,

            validators: [
                Validators.required,
                Validators.maxLength(1000)
            ]
        });

    ngOnInit(): void {
        this.load(0);
    }

    load(page: number): void {

        if (
            page < 0
            || this.loading()
            || this.actionLoading()
            || this.detailLoading()
        ) {
            return;
        }

        this.loading.set(true);

        this.errorMessage.set('');

        this.closeDetails();

        this.result.set(null);

        this.service.list(
            this.status(),
            page,
            20
        )
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.loading.set(false))
            )
            .subscribe({

                next: response => {
                    this.result.set(response);
                },

                error: error => {
                    this.handleError(error);
                }
            });
    }

    changeStatus(value: string): void {

        if (
            this.loading()
            || this.actionLoading()
            || this.detailLoading()
            || !this.statuses.some(
                status => status.value === value
            )
        ) {
            return;
        }

        this.status.set(value as TenantRegistrationStatus);

        this.successMessage.set('');

        this.load(0);
    }

    openDetails(registrationId: string): void {

        if (
            this.loading()
            || this.detailLoading()
            || this.actionLoading()
        ) {
            return;
        }

        this.detailLoading.set(true);

        this.errorMessage.set('');

        this.successMessage.set('');

        this.selected.set(null);

        this.pendingAction.set(null);

        this.rejectionReason.reset();

        this.service.findById(registrationId)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.detailLoading.set(false))
            )
            .subscribe({

                next: detail => {
                    this.selected.set(detail);
                },

                error: error => this.handleError(error)
            });
    }

    closeDetails(): void {

        if (this.actionLoading() || this.detailLoading()) {
            return;
        }

        this.selected.set(null);

        this.pendingAction.set(null);

        this.rejectionReason.reset();
    }

    prepareAction(action: ManagementAction): void {

        const registration = this.selected();

        if (!registration || this.actionLoading()) {
            return;
        }

        if (!this.canExecute(registration, action)) {
            return;
        }

        this.rejectionReason.reset();

        this.errorMessage.set('');

        this.pendingAction.set(action);
    }

    cancelAction(): void {

        if (this.actionLoading()) {
            return;
        }

        this.pendingAction.set(null);

        this.rejectionReason.reset();
    }

    confirmAction(): void {

        const registration = this.selected();

        const action = this.pendingAction();

        if (
            !registration
            || !action
            || this.actionLoading()
            || !this.canExecute(registration, action)
        ) {
            return;
        }

        let request: Observable<unknown>;

        let message: string;

        switch (action) {

            case 'APPROVE':

                request = this.service.approve(
                    registration.id
                );

                message =
                    'Solicitação aprovada. O estabelecimento foi provisionado.';

                break;

            case 'REJECT': {

                this.rejectionReason.markAsTouched();

                const reason =
                    this.rejectionReason.value.trim();

                if (
                    this.rejectionReason.invalid
                    || !reason
                ) {
                    this.errorMessage.set(
                        'Informe o motivo da recusa.'
                    );
                    return;
                }

                request = this.service.reject(
                    registration.id,
                    reason
                );

                message = 'Solicitação recusada.';

                break;
            }

            case 'RESEND':

                request = this.service.resendInvitation(
                    registration.id
                );

                message = 'Reenvio do convite solicitado.';

                break;
        }

        this.actionLoading.set(true);

        this.errorMessage.set('');

        this.successMessage.set('');

        request.pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => this.actionLoading.set(false))

        ).subscribe({

            next: () => {

                this.actionLoading.set(false);

                this.successMessage.set(message);

                this.closeDetails();

                this.load(0);
            },

            error: error => {

                this.pendingAction.set(null);

                this.handleError(error);
            }
        });
    }

    canExecute(
        registration: TenantRegistration,
        action: ManagementAction
    ): boolean {

        if (action === 'RESEND') {

            return registration.status === 'APPROVED'
                && !registration.ownerActivatedAt;
        }

        return registration.status === 'PENDING_REVIEW'
            && !!registration.emailVerifiedAt;
    }

    hasNextPage(): boolean {

        const result = this.result();

        return !!result
            && (result.page + 1) * result.size
            < result.totalElements;
    }

    private handleError(error: HttpErrorResponse): void {

        switch (error.status) {

            case 401:

                this.errorMessage.set(
                    'Sua sessão expirou. Acesse novamente.'
                );

                break;

            case 403:

                this.errorMessage.set(
                    'Você não possui permissão para esta operação.'
                );

                break;

            case 409:

                this.errorMessage.set(
                    'O estado da solicitação mudou. Atualize a listagem antes de tentar novamente.'
                );

                break;

            case 429:

                this.errorMessage.set(
                    'Limite de solicitações atingido. Aguarde alguns instantes.'
                );

                break;

            default:

                this.errorMessage.set(
                    'Não foi possível concluir a operação. Atualize a listagem e confira a situação atual.'
                );
        }
    }
}
