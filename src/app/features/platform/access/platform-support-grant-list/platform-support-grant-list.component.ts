import { PlatformRecordChoice } from '../components/platform-record-picker/platform-record-picker.component';
import { recordIdentityLabel } from '../../../../shared/utils/record-identity.util';
import { formatBusinessRecordNumber } from '../../../../shared/utils/business-record-number.util';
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
    Subscription,
    take
} from 'rxjs';

import {
    SupportGrant,
    SupportGrantStatus
} from '../../../access/models/support-grant.model';

import {
    MAX_SUPPORT_GRANT_PERMISSIONS,
    SupportGrantPermissionCatalog
} from '../../../access/models/support-grant-permission.model';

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
    isCreatedSupportGrantResponse,
    normalizeCreateSupportGrantRequest
} from '../../../access/validators/support-grant.validator';

import {
    isSupportGrantSelectionAllowed,
    normalizeSupportGrantPermissionCatalog
} from '../../../access/validators/support-grant-permission.validator';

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
        readonly userLabel: string;
        readonly tenantLabel: string;
    }
    | {
        readonly type: 'REVOKE';
        readonly grant: SupportGrant;
    };

interface SupportConfirmation {
    readonly session: PlatformAccessSessionSnapshot;
    readonly operation: SupportOperation;
}

interface SupportReconciliation {
    readonly confirmation: SupportConfirmation;
    readonly startedAt: number;
    readonly grantId: string | null;
}

@Component({
    selector: 'app-platform-support-grant-list',
    standalone: false,
    templateUrl: './platform-support-grant-list.component.html',
    styleUrl: './platform-support-grant-list.component.scss'
})
export class PlatformSupportGrantListComponent
    implements OnInit {
    readonly identityLabel = recordIdentityLabel;
    readonly grantRecordLabel = formatBusinessRecordNumber;
    readonly selectedBeneficiary = signal<PlatformRecordChoice | null>(null);
    readonly selectedEstablishment = signal<PlatformRecordChoice | null>(null);

    private choiceLabel(choice: PlatformRecordChoice | null, id: string): string {
        return choice && choice.id.toLowerCase() === id.toLowerCase()
            ? choice.label : 'Identificação indisponível';
    }


    private readonly service = inject(SupportGrantService);

    private readonly sessions = inject(
        PlatformAccessSessionService
    );

    private readonly destroyRef = inject(DestroyRef);

    private readonly session =
        signal<PlatformAccessSessionSnapshot | null>(null);

    private readSubscription?: Subscription;

    private writeSubscription?: Subscription;

    private catalogSubscription?: Subscription;

    private revision = 0;

    private catalogRevision = 0;

    private initialized = false;

    private destroyed = false;

    private reconciliation: SupportReconciliation | null = null;

    readonly loading = signal(false);

    readonly executing = signal(false);

    readonly uncertain = signal(false);

    readonly creating = signal(false);

    readonly catalogLoading = signal(false);

    readonly catalogError = signal<string | null>(null);

    readonly error = signal<string | null>(null);

    readonly success = signal<string | null>(null);

    readonly catalog =
        signal<SupportGrantPermissionCatalog>([]);

    readonly selectedPermissionCodes =
        signal<readonly string[]>([]);

    readonly result =
        signal<SupportGrantPageResponse | null>(null);

    readonly confirmation =
        signal<SupportConfirmation | null>(null);

    readonly reconciledGrant =
        signal<SupportGrant | null>(null);

    readonly maxPermissions = MAX_SUPPORT_GRANT_PERMISSIONS;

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

        status: new FormControl<SupportGrantStatus | ''>(
            '',
            { nonNullable: true }
        )
    });

    readonly createForm = new FormGroup({

        userId: new FormControl('', {
            nonNullable: true,
            validators: [Validators.required]
        }),

        tenantId: new FormControl('', {
            nonNullable: true,
            validators: [Validators.required]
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

    readonly sessionValid = computed(() =>
        this.sessions.isCurrent(this.session())
    );

    readonly grants = computed(() =>
        this.sessionValid()
            ? this.result()?.content ?? []
            : []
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

    readonly catalogAvailable = computed(() =>
        this.sessionValid()
        && !this.catalogLoading()
        && this.catalogError() === null
        && this.catalog().length > 0
    );

    readonly selectionValid = computed(() =>
        this.catalogAvailable()
        && isSupportGrantSelectionAllowed(
            this.selectedPermissionCodes(),
            this.catalog()
        )
    );

    readonly canCreate = computed(() =>
        !this.locked()
        && !this.uncertain()
        && this.catalogAvailable()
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

                if (this.destroyed) {
                    return;
                }

                const previous = this.session();

                if (this.sameSnapshot(previous, current)) {
                    return;
                }

                this.invalidateSession();

                this.session.set(current);

                if (this.initialized && current) {
                    this.load();
                    this.loadCatalog();
                }
            });
        });

        effect(() => {

            const disabled =
                this.locked() || this.uncertain();

            untracked(() => {

                if (disabled) {

                    this.filters.disable({
                        emitEvent: false
                    });

                    this.createForm.disable({
                        emitEvent: false
                    });

                } else {

                    this.filters.enable({
                        emitEvent: false
                    });

                    this.createForm.enable({
                        emitEvent: false
                    });
                }
            });
        });

        this.destroyRef.onDestroy(() => {

            this.destroyed = true;

            this.cancelRequests();
        });
    }

    ngOnInit(): void {

        if (this.initialized) {
            return;
        }

        this.initialized = true;

        const current = this.sessions.capture();

        this.session.set(current);

        if (current) {

            this.load();

            this.loadCatalog();
        }
    }

    reload(): void {

        if (this.locked()) {
            return;
        }

        if (this.uncertain()) {

            this.reconcile();

            return;
        }

        this.error.set(null);

        this.success.set(null);

        this.load();

        this.loadCatalog();
    }

    retryCatalog(): void {

        if (
            !this.sessionValid()
            || this.catalogLoading()
            || this.executing()
            || this.confirmation() !== null
        ) {
            return;
        }

        this.loadCatalog();
    }

    isPermissionSelected(code: string): boolean {

        return this.selectedPermissionCodes().includes(code);
    }

    permissionDescription(code: string): string {

        return this.catalog()
            .find(permission => permission.code === code)
            ?.description ?? code;
    }

    canTogglePermission(code: string): boolean {

        if (
            !this.creating()
            || !this.canCreate()
            || !this.catalog().some(
                permission => permission.code === code
            )
        ) {
            return false;
        }

        return this.isPermissionSelected(code)
            || this.selectedPermissionCodes().length
            < this.maxPermissions;
    }

    togglePermission(
        code: string,
        selected: boolean
    ): void {

        if (!this.canTogglePermission(code)) {
            return;
        }

        const current = this.selectedPermissionCodes();

        if (selected && !current.includes(code)) {

            this.selectedPermissionCodes.set(
                Object.freeze([...current, code].sort())
            );

        } else if (!selected) {

            this.selectedPermissionCodes.set(
                Object.freeze(
                    current.filter(value => value !== code)
                )
            );
        }
    }

    clearPermissionSelection(): void {

        if (!this.locked() && !this.uncertain()) {

            this.selectedPermissionCodes.set([]);
        }
    }

    applyFilters(): void {

        if (this.locked() || this.uncertain()) {
            return;
        }

        const values = this.filters.getRawValue();

        const userId = values.userId.trim();

        const tenantId = values.tenantId.trim();

        if (
            (userId && !isAccessUuid(userId))
            || (tenantId && !isAccessUuid(tenantId))
        ) {

            this.error.set(
                'Informe identificadores UUID válidos nos filtros.'
            );

            return;
        }

        this.activeQuery = {
            page: 0,
            size: this.size(),
            ...(userId
                ? { userId: userId.toLowerCase() }
                : {}),
            ...(tenantId
                ? { tenantId: tenantId.toLowerCase() }
                : {}),
            ...(values.status
                ? { status: values.status }
                : {})
        };

        this.page.set(0);

        this.error.set(null);

        this.load();
    }

    clearFilters(): void {

        if (this.locked() || this.uncertain()) {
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

        if (this.locked() || this.uncertain()) {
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

        this.resetCreateForm();

        this.error.set(null);

        this.success.set(null);

        this.creating.set(true);
    }

    closeCreate(): void {

        if (this.locked() || this.uncertain()) {
            return;
        }

        this.resetCreateForm();

        this.creating.set(false);
    }

    prepareCreate(): void {

        if (!this.creating() || !this.canCreate()) {
            return;
        }

        this.createForm.markAllAsTouched();

        const values = this.createForm.getRawValue();

        const session = this.session();

        if (!session || !this.sessions.isCurrent(session)) {
            return;
        }

        if (
            this.createForm.invalid
            || !isAccessUuid(values.userId.trim())
            || !isAccessUuid(values.tenantId.trim())
            || !Number.isInteger(values.durationHours)
            || values.durationHours < 1
            || values.durationHours > 24
        ) {

            this.error.set(
                'Verifique os identificadores, a duração e a justificativa.'
            );

            return;
        }

        if (
            this.sessions.isCurrentUser(
                values.userId.trim()
            )
        ) {

            this.error.set(
                'Não é permitido conceder acesso de suporte a si mesmo.'
            );

            return;
        }

        if (!this.selectionValid()) {

            this.error.set(
                'Selecione entre 1 e 50 permissões disponíveis no catálogo.'
            );

            return;
        }

        try {

            const now = Date.now();

            const request = normalizeCreateSupportGrantRequest({

                userId: values.userId.trim(),

                tenantId: values.tenantId.trim(),

                reason: values.reason.trim(),

                expiresAt: new Date(
                    now + values.durationHours * 3_600_000
                ).toISOString(),

                permissionCodes: this.selectedPermissionCodes()

            }, now);

            this.error.set(null);

            this.confirmation.set(
                Object.freeze({

                    session: Object.freeze({ ...session }),

                    operation: Object.freeze({
                        type: 'CREATE' as const,
                        request,
                        userLabel: this.choiceLabel(this.selectedBeneficiary(), request.userId),
                        tenantLabel: this.choiceLabel(this.selectedEstablishment(), request.tenantId)
                    })
                })
            );

        } catch {

            this.error.set(
                'Os dados da concessão são inválidos.'
            );
        }
    }

    canRevoke(grant: SupportGrant): boolean {

        return !this.locked()
            && !this.uncertain()
            && grant.status === 'ACTIVE'
            && grant.revokedAt === null
            && Date.parse(grant.expiresAt) > Date.now()
            && this.grants().some(
                current => current.id === grant.id
                    && current.status === 'ACTIVE'
            );
    }

    prepareRevoke(grant: SupportGrant): void {

        if (!this.canRevoke(grant)) {
            return;
        }

        const session = this.session();

        if (!session || !this.sessions.isCurrent(session)) {
            return;
        }

        const current = this.grants().find(
            value => value.id === grant.id
        );

        if (!current) {
            return;
        }

        this.error.set(null);

        this.success.set(null);

        this.confirmation.set(
            Object.freeze({

                session: Object.freeze({ ...session }),

                operation: Object.freeze({

                    type: 'REVOKE' as const,

                    grant: Object.freeze({
                        ...current,
                        permissionCodes: Object.freeze(
                            [...current.permissionCodes]
                        )
                    })
                })
            })
        );
    }

    cancelConfirmation(): void {

        if (!this.executing()) {

            this.confirmation.set(null);
        }
    }

    confirmOperation(): void {

        const confirmation = this.confirmation();

        if (
            !confirmation
            || this.executing()
            || this.loading()
            || this.uncertain()
            || !this.sessions.isCurrent(confirmation.session)
        ) {
            return;
        }

        const operation = confirmation.operation;

        if (operation.type === 'CREATE') {

            if (
                !this.catalogAvailable()
                || !isSupportGrantSelectionAllowed(
                    operation.request.permissionCodes,
                    this.catalog()
                )
                || this.sessions.isCurrentUser(
                    operation.request.userId
                )
            ) {

                this.confirmation.set(null);

                this.error.set(
                    'A concessão não corresponde mais ao catálogo ou à sessão atual.'
                );

                return;
            }

            try {

                normalizeCreateSupportGrantRequest(
                    operation.request
                );

            } catch {

                this.confirmation.set(null);

                this.error.set(
                    'A concessão expirou ou possui dados inválidos. Revise os dados.'
                );

                return;
            }

        } else if (

            operation.grant.status !== 'ACTIVE'
            || operation.grant.revokedAt !== null
            || Date.parse(operation.grant.expiresAt)
            <= Date.now()

        ) {

            this.confirmation.set(null);

            this.error.set(
                'Esta concessão não está mais ativa.'
            );

            this.load();

            return;
        }

        this.error.set(null);

        this.success.set(null);

        this.reconciledGrant.set(null);

        this.executing.set(true);

        this.confirmation.set(null);

        this.reconciliation = {

            confirmation,

            startedAt: Date.now(),

            grantId: operation.type === 'REVOKE'
                ? operation.grant.id
                : null
        };

        const revision = ++this.revision;

        const session = confirmation.session;

        const request$: Observable<SupportGrant | void> =
            operation.type === 'CREATE'

                ? this.service.create(
                    this.sessions.context,
                    operation.request
                )

                : this.service.revoke(
                    this.sessions.context,
                    operation.grant.id
                );

        this.writeSubscription = request$
            .pipe(take(1))
            .subscribe({

                next: response => {

                    if (!this.isCurrent(revision, session)) {
                        return;
                    }

                    this.executing.set(false);

                    this.uncertain.set(true);

                    if (operation.type === 'CREATE') {

                        if (
                            !isCreatedSupportGrantResponse(
                                response,
                                operation.request
                            )
                            || response.grantedBy.toLowerCase()
                            !== session.userId.toLowerCase()
                        ) {

                            this.error.set(
                                'A resposta da criação não corresponde à operação solicitada.'
                            );

                            this.reconcile();

                            return;
                        }

                        if (this.reconciliation) {

                            this.reconciliation = {
                                ...this.reconciliation,
                                grantId: response.id
                            };
                        }

                        this.resetCreateForm();

                        this.creating.set(false);
                    }

                    this.reconcile();
                },

                error: (error: unknown) => {

                    if (!this.isCurrent(revision, session)) {
                        return;
                    }

                    this.executing.set(false);

                    if (this.isUncertainError(error)) {

                        this.uncertain.set(true);

                        this.error.set(
                            'Não foi possível confirmar o resultado. A operação não será reenviada automaticamente.'
                        );

                        this.reconcile();

                        return;
                    }

                    this.clearReconciliation();

                    this.error.set(
                        resolvePlatformHttpError(error).message
                    );
                }
            });
    }

    statusLabel(status: SupportGrantStatus): string {

        switch (status) {

            case 'ACTIVE':
                return 'Ativa';

            case 'EXPIRED':
                return 'Expirada';

            case 'REVOKED':
                return 'Revogada';
        }
    }

    private loadCatalog(): void {

        const session = this.session();

        if (
            !session
            || !this.sessions.isCurrent(session)
            || this.destroyed
        ) {
            return;
        }

        const revision = ++this.catalogRevision;

        this.catalogSubscription?.unsubscribe();

        this.catalogLoading.set(true);

        this.catalogError.set(null);

        this.catalog.set([]);

        this.selectedPermissionCodes.set([]);

        this.catalogSubscription = this.service
            .findAllowedPermissions(this.sessions.context)
            .pipe(take(1))
            .subscribe({

                next: response => {

                    if (
                        !this.isCurrentCatalog(
                            revision,
                            session
                        )
                    ) {
                        return;
                    }

                    try {

                        const catalog =
                            normalizeSupportGrantPermissionCatalog(
                                response
                            );

                        this.catalog.set(catalog);

                    } catch {

                        this.catalog.set([]);

                        this.catalogError.set(
                            'O catálogo de permissões recebido é inválido.'
                        );
                    }

                    this.catalogLoading.set(false);
                },

                error: (error: unknown) => {

                    if (
                        !this.isCurrentCatalog(
                            revision,
                            session
                        )
                    ) {
                        return;
                    }

                    this.catalogLoading.set(false);

                    this.catalog.set([]);

                    this.selectedPermissionCodes.set([]);

                    this.catalogError.set(
                        resolvePlatformHttpError(error).message
                    );
                }
            });
    }

    private load(): void {

        const session = this.session();

        if (
            !session
            || !this.sessions.isCurrent(session)
            || this.destroyed
        ) {
            return;
        }

        const revision = ++this.revision;

        this.readSubscription?.unsubscribe();

        this.loading.set(true);

        this.result.set(null);

        const query: SupportGrantQueryRequest = {

            ...this.activeQuery,

            page: this.page(),

            size: this.size()
        };

        this.readSubscription = this.service
            .findAll(this.sessions.context, query)
            .pipe(take(1))
            .subscribe({

                next: response => {

                    if (!this.isCurrent(revision, session)) {
                        return;
                    }

                    this.loading.set(false);

                    const lastPage = Math.max(
                        0,
                        response.totalPages - 1
                    );

                    if (query.page > lastPage) {

                        this.page.set(lastPage);

                        this.load();

                        return;
                    }

                    this.result.set(response);
                },

                error: (error: unknown) => {

                    if (!this.isCurrent(revision, session)) {
                        return;
                    }

                    this.loading.set(false);

                    this.result.set(null);

                    this.error.set(
                        resolvePlatformHttpError(error).message
                    );
                }
            });
    }

    private reconcile(): void {

        const pending = this.reconciliation;

        if (
            !pending
            || !this.sessions.isCurrent(
                pending.confirmation.session
            )
            || this.destroyed
        ) {
            return;
        }

        const session = pending.confirmation.session;

        const operation = pending.confirmation.operation;

        const revision = ++this.revision;

        this.readSubscription?.unsubscribe();

        this.loading.set(true);

        this.uncertain.set(true);

        const response$: Observable<
            SupportGrant | SupportGrantPageResponse
        > = pending.grantId

                ? this.service.findById(
                    this.sessions.context,
                    pending.grantId
                )

                : this.service.findAll(
                    this.sessions.context,
                    {
                        page: 0,
                        size: 100,
                        ...(operation.type === 'CREATE'
                            ? {
                                userId: operation.request.userId,
                                tenantId: operation.request.tenantId
                            }
                            : {})
                    }
                );

        this.readSubscription = response$
            .pipe(take(1))
            .subscribe({

                next: response => {

                    if (!this.isCurrent(revision, session)) {
                        return;
                    }

                    this.loading.set(false);

                    let candidates: readonly SupportGrant[];

                    if ('content' in response) {

                        if (response.totalPages > 1) {

                            this.error.set(
                                'Existem múltiplas páginas de histórico. Não foi possível reconciliar a operação com segurança.'
                            );

                            return;
                        }

                        candidates = response.content;

                    } else {

                        candidates = [response];
                    }

                    const matches = candidates.filter(
                        grant => this.matchesReconciliation(
                            pending,
                            grant
                        )
                    );

                    if (matches.length !== 1) {

                        this.error.set(
                            'Resultado ainda indeterminado. Consulte novamente antes de realizar outra alteração.'
                        );

                        return;
                    }

                    const grant = matches[0];

                    this.reconciledGrant.set(grant);

                    /*
                     * Sem o ID retornado pela criação,
                     * a correspondência de atributos não
                     * comprova a identidade da operação.
                     */
                    if (
                        operation.type === 'CREATE'
                        && pending.grantId === null
                    ) {

                        this.error.set(
                            'Foi encontrada uma concessão compatível, mas não é possível comprovar que pertence à solicitação original. Revise o histórico.'
                        );

                        return;
                    }

                    this.clearReconciliation();

                    this.error.set(null);

                    if (operation.type === 'CREATE') {

                        this.resetCreateForm();

                        this.creating.set(false);

                        this.success.set(
                            'Concessão criada e confirmada no servidor.'
                        );

                    } else {

                        this.success.set(
                            'Revogação confirmada no servidor.'
                        );
                    }

                    this.load();
                },

                error: (error: unknown) => {

                    if (!this.isCurrent(revision, session)) {
                        return;
                    }

                    this.loading.set(false);

                    this.error.set(
                        'Não foi possível reconciliar a operação. '
                        + resolvePlatformHttpError(error).message
                    );
                }
            });
    }

    private matchesReconciliation(
        pending: SupportReconciliation,
        grant: SupportGrant
    ): boolean {

        const operation = pending.confirmation.operation;

        if (
            pending.grantId
            && grant.id.toLowerCase()
            !== pending.grantId.toLowerCase()
        ) {
            return false;
        }

        if (operation.type === 'REVOKE') {

            return grant.id.toLowerCase()
                === operation.grant.id.toLowerCase()

                && grant.status === 'REVOKED'

                && grant.revokedAt !== null;
        }

        return isCreatedSupportGrantResponse(
            grant,
            operation.request
        )

            && grant.grantedBy.toLowerCase()
            === pending.confirmation.session.userId
                .toLowerCase();
    }

    private isCurrent(
        revision: number,
        session: PlatformAccessSessionSnapshot
    ): boolean {

        return !this.destroyed

            && revision === this.revision

            && this.sessions.isCurrent(session);
    }

    private isCurrentCatalog(
        revision: number,
        session: PlatformAccessSessionSnapshot
    ): boolean {

        return !this.destroyed

            && revision === this.catalogRevision

            && this.sessions.isCurrent(session);
    }

    private sameSnapshot(
        first: PlatformAccessSessionSnapshot | null,
        second: PlatformAccessSessionSnapshot | null
    ): boolean {

        if (!first || !second) {

            return first === second;
        }

        return first.userId === second.userId

            && first.generation === second.generation;
    }

    private isUncertainError(error: unknown): boolean {

        if (!(error instanceof HttpErrorResponse)) {
            return true;
        }

        return error.status === 0

            || error.status === 404

            || error.status === 408

            || error.status === 409

            || error.status >= 500

            || (
                error.status >= 200
                && error.status < 300
            );
    }

    private resetCreateForm(): void {
        this.selectedBeneficiary.set(null);
        this.selectedEstablishment.set(null);

        this.createForm.reset({

            userId: '',

            tenantId: '',

            durationHours: 2,

            reason: ''

        }, {
            emitEvent: false
        });

        this.selectedPermissionCodes.set([]);
    }

    private clearReconciliation(): void {

        this.reconciliation = null;

        this.uncertain.set(false);
    }

    private cancelRequests(): void {

        ++this.revision;

        ++this.catalogRevision;

        this.readSubscription?.unsubscribe();

        this.writeSubscription?.unsubscribe();

        this.catalogSubscription?.unsubscribe();

        this.readSubscription = undefined;

        this.writeSubscription = undefined;

        this.catalogSubscription = undefined;
    }

    private invalidateSession(): void {

        this.cancelRequests();

        this.loading.set(false);

        this.executing.set(false);

        this.creating.set(false);

        this.catalogLoading.set(false);

        this.catalogError.set(null);

        this.catalog.set([]);

        this.selectedPermissionCodes.set([]);

        this.result.set(null);

        this.confirmation.set(null);

        this.reconciledGrant.set(null);

        this.error.set(null);

        this.success.set(null);

        this.clearReconciliation();

        this.resetCreateForm();

        this.filters.reset({

            userId: '',

            tenantId: '',

            status: ''

        }, {
            emitEvent: false
        });

        this.page.set(0);

        this.size.set(20);

        this.activeQuery = {
            page: 0,
            size: 20
        };
    }
}
