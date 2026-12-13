import {
    Component,
    DestroyRef,
    OnInit,
    computed,
    effect,
    inject,
    signal,
    untracked
} from '@angular/core';

import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    FormControl,
    FormGroup,
    Validators
} from '@angular/forms';

import {
    Observable,
    Subscription
} from 'rxjs';

import {
    SupportGrant,
    SupportGrantStatus
} from '../../../access/models/support-grant.model';

import {
    CreateSupportGrantRequest,
    SupportGrantQueryRequest
} from '../../../access/requests/support-grant.request';

import {
    SupportGrantPageResponse
} from '../../../access/responses/support-grant.response';

import {
    SupportGrantService
} from '../../../access/services/support-grant.service';

import {
    isAccessUuid
} from '../../../access/validators/access-request.validator';

import {
    normalizeCreateSupportGrantRequest
} from '../../../access/validators/support-grant.validator';

import {
    PlatformAccessSessionService,
    PlatformAccessSessionSnapshot
} from '../platform-access-session.service';

import {
    resolvePlatformHttpError
} from '../../utils/platform-http-error';

type SupportOperation =
    | {
        readonly type: 'CREATE';
        readonly request: CreateSupportGrantRequest;
    }
    | {
        readonly type: 'REVOKE';
        readonly grant: SupportGrant;
    };

type SupportOperationResponse =
    SupportGrant | void;

type SupportReconciliationResponse =
    SupportGrant | SupportGrantPageResponse;

interface SupportConfirmation {

    readonly session: PlatformAccessSessionSnapshot;

    readonly operation: SupportOperation;
}

@Component({
    selector: 'app-platform-support-grant-list',
    standalone: false,
    templateUrl: './platform-support-grant-list.component.html',
    styleUrl: './platform-support-grant-list.component.scss'
})
export class PlatformSupportGrantListComponent
    implements OnInit {

    private readonly service =
        inject(SupportGrantService);

    private readonly sessions =
        inject(PlatformAccessSessionService);

    private readonly destroyRef =
        inject(DestroyRef);

    private readonly session =
        signal<PlatformAccessSessionSnapshot | null>(null);

    private readSubscription?: Subscription;

    private writeSubscription?: Subscription;

    private revision = 0;

    private destroyed = false;

    private initialized = false;

    readonly loading = signal(false);

    readonly executing = signal(false);

    readonly uncertain = signal(false);

    readonly creating = signal(false);

    readonly error = signal<string | null>(null);

    readonly success = signal<string | null>(null);

    readonly result =
        signal<SupportGrantPageResponse | null>(null);

    readonly confirmation =
        signal<SupportConfirmation | null>(null);

    readonly page = signal(0);

    readonly size = signal(20);

    readonly pageSizes = [10, 20, 50, 100];

    readonly filters = new FormGroup({

        userId: new FormControl('', {
            nonNullable: true
        }),

        tenantId: new FormControl('', {
            nonNullable: true
        }),

        status: new FormControl<
            SupportGrantStatus | ''
        >('', {
            nonNullable: true
        })
    });

    readonly createForm = new FormGroup({

        userId: new FormControl('', {
            nonNullable: true,
            validators: [
                Validators.required
            ]
        }),

        tenantId: new FormControl('', {
            nonNullable: true,
            validators: [
                Validators.required
            ]
        }),

        durationHours: new FormControl(2, {
            nonNullable: true,
            validators: [
                Validators.required,
                Validators.min(1),
                Validators.max(24)
            ]
        }),

        reason: new FormControl('', {
            nonNullable: true,
            validators: [
                Validators.required,
                Validators.maxLength(500)
            ]
        })
    });

    private activeQuery: SupportGrantQueryRequest = {
        page: 0,
        size: 20
    };

    private reconciliationQuery:
        SupportGrantQueryRequest | null = null;

    private reconciliationGrantId:
        string | null = null;

    readonly sessionValid = computed(() =>
        this.sessions.isCurrent(
            this.session()
        )
    );

    readonly grants = computed(() =>
        this.result()?.content ?? []
    );

    readonly totalElements = computed(() =>
        this.result()?.totalElements ?? 0
    );

    readonly totalPages = computed(() =>
        this.result()?.totalPages ?? 0
    );

    readonly locked = computed(() =>
        this.loading()
        || this.executing()
        || this.confirmation() !== null
        || !this.sessionValid()
    );

    readonly canCreate = computed(() =>
        !this.locked()
        && !this.uncertain()
    );

    readonly canPrevious = computed(() =>
        !this.locked()
        && !this.uncertain()
        && this.page() > 0
    );

    readonly canNext = computed(() =>
        !this.locked()
        && !this.uncertain()
        && this.page() + 1 < this.totalPages()
    );

    constructor() {

        effect(() => {

            const current = this.sessions.capture();

            untracked(() => {

                if (!this.initialized) {
                    return;
                }

                if (
                    this.sessions.isCurrent(
                        this.session()
                    )
                ) {
                    return;
                }

                this.invalidateSession();

                if (current) {
                    this.session.set(current);
                    this.load();
                }
            });
        });

        effect(() => {

            const disabled =
                this.locked()
                || this.uncertain();

            if (disabled) {

                this.createForm.disable({
                    emitEvent: false
                });

                this.filters.disable({
                    emitEvent: false
                });

            } else {

                this.createForm.enable({
                    emitEvent: false
                });

                this.filters.enable({
                    emitEvent: false
                });
            }
        });

        this.destroyRef.onDestroy(() => {

            this.destroyed = true;

            this.cancelRequests();
        });
    }

    ngOnInit(): void {

        this.session.set(
            this.sessions.capture()
        );

        this.initialized = true;

        if (!this.sessionValid()) {

            this.error.set(
                'Sessão administrativa indisponível.'
            );

            return;
        }

        this.load();
    }

    reload(): void {

        if (
            this.locked()
            || !this.sessionValid()
        ) {
            return;
        }

        if (this.uncertain()) {

            this.reconcile();

            return;
        }

        this.load();
    }

    applyFilters(): void {

        if (
            this.locked()
            || this.uncertain()
        ) {
            return;
        }

        const values =
            this.filters.getRawValue();

        const userId =
            values.userId.trim();

        const tenantId =
            values.tenantId.trim();

        if (
            (userId && !isAccessUuid(userId))
            || (tenantId && !isAccessUuid(tenantId))
        ) {

            this.error.set(
                'Informe identificadores UUID válidos.'
            );

            return;
        }

        this.page.set(0);

        this.activeQuery = {
            page: 0,
            size: this.size(),

            ...(userId ? {
                userId: userId.toLowerCase()
            } : {}),

            ...(tenantId ? {
                tenantId: tenantId.toLowerCase()
            } : {}),

            ...(values.status ? {
                status: values.status
            } : {})
        };

        this.load();
    }

    clearFilters(): void {

        if (
            this.locked()
            || this.uncertain()
        ) {
            return;
        }

        this.filters.reset({
            userId: '',
            tenantId: '',
            status: ''
        });

        this.applyFilters();
    }

    previous(): void {

        if (!this.canPrevious()) {
            return;
        }

        this.page.update(value => value - 1);

        this.load();
    }

    next(): void {

        if (!this.canNext()) {
            return;
        }

        this.page.update(value => value + 1);

        this.load();
    }

    changePageSize(value: string): void {

        if (
            this.locked()
            || this.uncertain()
        ) {
            return;
        }

        const size = Number(value);

        if (!this.pageSizes.includes(size)) {
            return;
        }

        this.size.set(size);

        this.page.set(0);

        this.load();
    }

    openCreate(): void {

        if (!this.canCreate()) {
            return;
        }

        this.success.set(null);

        this.error.set(null);

        this.creating.set(true);
    }

    closeCreate(): void {

        if (
            this.executing()
            || this.confirmation()
        ) {
            return;
        }

        this.creating.set(false);

        this.resetCreateForm();
    }

    prepareCreate(): void {

        if (
            !this.canCreate()
            || !this.creating()
        ) {
            return;
        }

        this.createForm.markAllAsTouched();

        if (this.createForm.invalid) {
            return;
        }

        const session = this.session();

        if (!session) {
            return;
        }

        const values =
            this.createForm.getRawValue();

        if (
            !Number.isInteger(values.durationHours)
            || values.durationHours < 1
            || values.durationHours > 24
        ) {

            this.error.set(
                'Informe uma validade entre 1 e 24 horas.'
            );

            return;
        }

        const userId =
            values.userId.trim();

        if (
            userId.toLowerCase()
            === session.userId.toLowerCase()
        ) {

            this.error.set(
                'Não é permitido conceder suporte a si mesmo.'
            );

            return;
        }

        try {

            const now = Date.now();

            const request =
                normalizeCreateSupportGrantRequest({

                    userId,

                    tenantId:
                        values.tenantId.trim(),

                    reason:
                        values.reason,

                    expiresAt:
                        new Date(
                            now
                            + values.durationHours
                            * 60
                            * 60
                            * 1000
                        ).toISOString()

                }, now);

            this.error.set(null);

            this.confirmation.set({
                session,
                operation: {
                    type: 'CREATE',
                    request
                }
            });

        } catch {

            this.error.set(
                'Verifique os dados da concessão.'
            );
        }
    }

    canRevoke(grant: SupportGrant): boolean {

        return !this.locked()
            && !this.uncertain()
            && grant.status === 'ACTIVE'
            && Date.parse(grant.expiresAt) > Date.now()
            && this.grants().some(
                item => item.id === grant.id
            );
    }

    prepareRevoke(grant: SupportGrant): void {

        const session = this.session();

        const currentGrant =
            this.grants().find(
                item => item.id === grant.id
            );

        if (
            !session
            || !currentGrant
            || !this.canRevoke(currentGrant)
        ) {
            return;
        }

        this.error.set(null);

        this.success.set(null);

        this.confirmation.set({
            session,
            operation: {
                type: 'REVOKE',
                grant: currentGrant
            }
        });
    }

    cancelConfirmation(): void {

        if (this.executing()) {
            return;
        }

        this.confirmation.set(null);
    }

    confirmOperation(): void {

        const confirmation =
            this.confirmation();

        if (
            !confirmation
            || this.executing()
            || this.loading()
            || this.uncertain()
            || !this.sessions.isCurrent(
                confirmation.session
            )
        ) {
            return;
        }

        const operation =
            confirmation.operation;

        if (operation.type === 'CREATE') {

            try {

                normalizeCreateSupportGrantRequest(
                    operation.request
                );

            } catch {

                this.confirmation.set(null);

                this.error.set(
                    'A validade informada não é mais válida.'
                );

                return;
            }

            this.reconciliationQuery = {
                page: 0,
                size: 100,
                userId: operation.request.userId,
                tenantId: operation.request.tenantId
            };

            this.reconciliationGrantId = null;

        } else {

            const grant = this.grants().find(
                item => item.id === operation.grant.id
            );

            if (
                !grant
                || grant.status !== 'ACTIVE'
                || Date.parse(grant.expiresAt) <= Date.now()
            ) {

                this.confirmation.set(null);

                this.error.set(
                    'A concessão não está mais disponível para revogação.'
                );

                this.load();

                return;
            }

            this.reconciliationQuery = null;

            this.reconciliationGrantId =
                operation.grant.id;
        }

        this.executing.set(true);

        this.error.set(null);

        this.success.set(null);

        const revision = ++this.revision;

        /*
         * Um único Observable com tipo de união.
         *
         * Evita a incompatibilidade entre as
         * assinaturas de subscribe() de
         * Observable<SupportGrant> e Observable<void>.
         */
        const request$: Observable<SupportOperationResponse> =
            operation.type === 'CREATE'

                ? this.service.create(
                    this.sessions.context,
                    operation.request
                )

                : this.service.revoke(
                    this.sessions.context,
                    operation.grant.id
                );

        this.writeSubscription =
            request$.subscribe({

                next: () => {

                    if (
                        !this.isCurrent(
                            revision,
                            confirmation.session
                        )
                    ) {
                        return;
                    }

                    this.executing.set(false);

                    this.confirmation.set(null);

                    this.creating.set(false);

                    this.resetCreateForm();

                    this.uncertain.set(true);

                    this.success.set(
                        operation.type === 'CREATE'
                            ? 'Concessão registrada.'
                            : 'Concessão revogada.'
                    );

                    this.reconcile();
                },

                error: (error: unknown) => {

                    if (
                        !this.isCurrent(
                            revision,
                            confirmation.session
                        )
                    ) {
                        return;
                    }

                    this.executing.set(false);

                    this.confirmation.set(null);

                    if (
                        this.isUncertainError(error)
                        || (
                            error instanceof HttpErrorResponse
                            && (
                                error.status === 404
                                || error.status === 409
                            )
                        )
                    ) {

                        this.uncertain.set(true);

                        this.error.set(
                            'O estado da concessão precisa ser consultado antes de outra operação.'
                        );

                        return;
                    }

                    this.clearReconciliation();

                    this.error.set(
                        resolvePlatformHttpError(
                            error
                        ).message
                    );
                }
            });
    }

    statusLabel(
        status: SupportGrantStatus
    ): string {

        switch (status) {

            case 'ACTIVE':
                return 'Ativa';

            case 'EXPIRED':
                return 'Expirada';

            case 'REVOKED':
                return 'Revogada';
        }
    }

    private load(): void {

        const session = this.session();

        if (
            !session
            || !this.sessionValid()
            || this.executing()
        ) {
            return;
        }

        this.readSubscription?.unsubscribe();

        const revision = ++this.revision;

        this.loading.set(true);

        this.error.set(null);

        this.result.set(null);

        const query: SupportGrantQueryRequest = {
            ...this.activeQuery,
            page: this.page(),
            size: this.size()
        };

        this.readSubscription =
            this.service.findAll(
                this.sessions.context,
                query
            ).subscribe({

                next: (response: SupportGrantPageResponse) => {

                    if (
                        !this.isCurrent(
                            revision,
                            session
                        )
                    ) {
                        return;
                    }

                    this.loading.set(false);

                    if (
                        response.totalPages > 0
                        && query.page >= response.totalPages
                    ) {

                        this.page.set(
                            response.totalPages - 1
                        );

                        this.load();

                        return;
                    }

                    if (response.totalPages === 0) {

                        this.page.set(0);
                    }

                    this.result.set(response);
                },

                error: (error: unknown) => {

                    if (
                        !this.isCurrent(
                            revision,
                            session
                        )
                    ) {
                        return;
                    }

                    this.loading.set(false);

                    this.error.set(
                        resolvePlatformHttpError(
                            error
                        ).message
                    );
                }
            });
    }

    private reconcile(): void {

        const session = this.session();

        if (
            !session
            || !this.sessionValid()
            || this.executing()
        ) {
            return;
        }

        this.readSubscription?.unsubscribe();

        const revision = ++this.revision;

        this.loading.set(true);

        /*
         * Um único Observable com tipo de união.
         *
         * O resultado pode representar uma concessão
         * individual ou uma página de concessões.
         */
        const request$:
            Observable<SupportReconciliationResponse> | null =

            this.reconciliationGrantId

                ? this.service.findById(
                    this.sessions.context,
                    this.reconciliationGrantId
                )

                : this.reconciliationQuery

                    ? this.service.findAll(
                        this.sessions.context,
                        this.reconciliationQuery
                    )

                    : null;

        if (!request$) {

            this.loading.set(false);

            this.error.set(
                'Não foi possível identificar a operação pendente.'
            );

            return;
        }

        this.readSubscription =
            request$.subscribe({

                next: (response: SupportReconciliationResponse) => {

                    if (
                        !this.isCurrent(
                            revision,
                            session
                        )
                    ) {
                        return;
                    }

                    /*
                     * Uma consulta bem-sucedida atualiza
                     * o estado conhecido, mas não comprova
                     * que uma requisição anterior com timeout
                     * deixou de executar no servidor.
                     */
                    if (
                        'content' in response
                        && response.totalPages > 1
                    ) {

                        this.loading.set(false);

                        this.error.set(
                            'O histórico possui mais registros. Verifique a concessão antes de repetir a operação.'
                        );

                        return;
                    }

                    this.loading.set(false);

                    if (!this.success()) {

                        this.error.set(
                            'Estado consultado. Uma operação anterior ainda pode ter sido processada. Não repita automaticamente.'
                        );

                        return;
                    }

                    this.clearReconciliation();

                    this.uncertain.set(false);

                    this.load();
                },

                error: (error: unknown) => {

                    if (
                        !this.isCurrent(
                            revision,
                            session
                        )
                    ) {
                        return;
                    }

                    this.loading.set(false);

                    this.uncertain.set(true);

                    this.error.set(
                        resolvePlatformHttpError(
                            error
                        ).message
                    );
                }
            });
    }

    private isCurrent(
        revision: number,
        session: PlatformAccessSessionSnapshot
    ): boolean {

        return !this.destroyed
            && revision === this.revision
            && this.sessions.isCurrent(session);
    }

    private isUncertainError(
        error: unknown
    ): boolean {

        return !(error instanceof HttpErrorResponse)
            || error.status === 0
            || error.status === 408
            || error.status >= 500
            || (
                error.status >= 200
                && error.status < 300
            );
    }

    private resetCreateForm(): void {

        this.createForm.reset({
            userId: '',
            tenantId: '',
            durationHours: 2,
            reason: ''
        });
    }

    private clearReconciliation(): void {

        this.reconciliationQuery = null;

        this.reconciliationGrantId = null;
    }

    private cancelRequests(): void {

        ++this.revision;

        this.readSubscription?.unsubscribe();

        this.writeSubscription?.unsubscribe();
    }

    private invalidateSession(): void {

        this.cancelRequests();

        this.session.set(null);

        this.result.set(null);

        this.confirmation.set(null);

        this.loading.set(false);

        this.executing.set(false);

        this.uncertain.set(false);

        this.creating.set(false);

        this.success.set(null);

        this.error.set(
            'A sessão administrativa foi alterada.'
        );

        this.clearReconciliation();

        this.resetCreateForm();

        this.filters.reset({
            userId: '',
            tenantId: '',
            status: ''
        });

        this.page.set(0);

        this.size.set(20);

        this.activeQuery = {
            page: 0,
            size: 20
        };
    }
}
