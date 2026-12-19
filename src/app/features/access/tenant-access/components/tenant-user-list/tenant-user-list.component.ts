import { businessRecordLabel } from '../../../../../shared/utils/business-record-number.util';
import {
    Component,
    DestroyRef,
    OnInit,
    computed,
    effect,
    inject,
    signal
} from '@angular/core';

import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    ActivatedRoute
} from '@angular/router';

import {
    FormControl,
    FormGroup,
    Validators
} from '@angular/forms';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    Subscription,
    combineLatest,
    forkJoin
} from 'rxjs';

import {
    AccessAuthenticationContext
} from '../../../models/access-context.model';

import {
    AccessUser
} from '../../../models/access-user.model';

import {
    AccessRole
} from '../../../models/access-role.model';

import {
    AccessPermission,
    AccessPermissionEffect
} from '../../../models/access-permission.model';

import {
    AccessUserPageResponse,
    AccessUserRolesResponse,
    AccessUserPermissionsResponse
} from '../../../responses/access-query.response';

import {
    AccessQueryService
} from '../../../services/access-query.service';

import {
    isAccessUuid,
    isTenantPermissionCode
} from '../../../validators/access-request.validator';

import {
    TenantAccessSessionSnapshot
} from '../../models/tenant-access-session.model';

import {
    TenantAccessOperation,
    TenantAccessOperationConfirmation
} from '../../models/tenant-access-operation.model';

import {
    TenantAccessSessionService
} from '../../services/tenant-access-session.service';

import {
    TenantAccessOperationService
} from '../../services/tenant-access-operation.service';

@Component({
    selector: 'app-tenant-user-list',
    standalone: false,
    templateUrl: './tenant-user-list.component.html',
    styleUrl: './tenant-user-list.component.scss'
})
export class TenantUserListComponent implements OnInit {
    readonly userRecordLabel = businessRecordLabel;


    private readonly route = inject(ActivatedRoute);

    private readonly destroyRef = inject(DestroyRef);

    private readonly query = inject(AccessQueryService);

    private readonly sessionService = inject(
        TenantAccessSessionService
    );

    private readonly operationService = inject(
        TenantAccessOperationService
    );

    private readonly session =
        signal<TenantAccessSessionSnapshot | null>(null);

    private pageSubscription?: Subscription;

    private detailSubscription?: Subscription;

    private operationSubscription?: Subscription;

    private pageRevision = 0;

    private detailRevision = 0;

    private operationRevision = 0;

    private destroyed = false;

    readonly tenantId = computed(
        () => this.session()?.context.tenantId ?? null
    );

    readonly pageSizes = [10, 20, 50] as const;

    readonly page = signal(0);

    readonly size = signal(20);

    readonly pageResponse =
        signal<AccessUserPageResponse | null>(null);

    readonly roles = signal<readonly AccessRole[]>([]);

    readonly permissions =
        signal<readonly AccessPermission[]>([]);

    readonly selectedUser =
        signal<AccessUser | null>(null);

    readonly userRoles =
        signal<AccessUserRolesResponse | null>(null);

    readonly userPermissions =
        signal<AccessUserPermissionsResponse | null>(null);

    readonly loading = signal(false);

    readonly detailLoading = signal(false);

    readonly executing = signal(false);

    readonly uncertain = signal(false);

    readonly error = signal<string | null>(null);

    readonly detailError = signal<string | null>(null);

    readonly operationError = signal<string | null>(null);

    readonly success = signal<string | null>(null);

    readonly confirmation =
        signal<TenantAccessOperationConfirmation | null>(null);

    readonly assignmentForm = new FormGroup({

        roleId: new FormControl('', {

            nonNullable: true,

            validators: [Validators.required]
        })
    });

    readonly overrideForm = new FormGroup({

        permission: new FormControl('', {

            nonNullable: true,

            validators: [Validators.required]
        }),

        effect: new FormControl<AccessPermissionEffect>(
            'ALLOW',
            {
                nonNullable: true,

                validators: [Validators.required]
            }
        )
    });

    readonly users = computed(
        () => this.pageResponse()?.content ?? []
    );

    readonly totalElements = computed(
        () => this.pageResponse()?.totalElements ?? 0
    );

    readonly totalPages = computed(
        () => this.pageResponse()?.totalPages ?? 0
    );

    readonly hasPreviousPage = computed(
        () => this.page() > 0
    );

    readonly hasNextPage = computed(
        () => this.page() + 1 < this.totalPages()
    );

    readonly interactionLocked = computed(
        () => this.executing()
            || this.confirmation() !== null
    );

    readonly detailsReady = computed(() => {

        const user = this.selectedUser();

        const roles = this.userRoles();

        const permissions = this.userPermissions();

        return !!user
            && !!roles
            && !!permissions
            && !this.detailLoading()
            && !this.detailError()
            && roles.userId.toLowerCase()
            === user.id.toLowerCase()
            && permissions.userId.toLowerCase()
            === user.id.toLowerCase();
    });

    readonly canManageRoles = computed(() => {

        const user = this.selectedUser();

        return !!user
            && this.detailsReady()
            && user.membershipStatus === 'ACTIVE'
            && !this.loading()
            && !this.interactionLocked()
            && !this.uncertain()
            && this.sessionService.isCurrent(this.session());
    });

    readonly canManageOverrides = computed(() => {

        const user = this.selectedUser();

        return this.canManageRoles()
            && !!user
            && user.membershipRole !== 'TENANT_OWNER'
            && !this.assignedRoles().some(
                role => role.code === 'TENANT_OWNER'
            );
    });

    readonly assignedRoles = computed(
        () => this.userRoles()?.roles ?? []
    );

    readonly availableRoles = computed(() => {

        const assignedIds = new Set(

            this.assignedRoles().map(
                role => role.id.toLowerCase()
            )
        );

        return this.roles().filter(role =>

            role.code !== 'TENANT_OWNER'

            && role.tenantId?.toLowerCase()
            === this.tenantId()

            && !assignedIds.has(
                role.id.toLowerCase()
            )
        );
    });

    readonly confirmationMessage = computed(() => {

        const confirmation = this.confirmation();

        if (!confirmation) {
            return '';
        }

        const operation = confirmation.operation;

        const userName =
            this.selectedUser()?.fullName ?? 'usuário';

        switch (operation.type) {

            case 'ASSIGN_USER_ROLE': {

                const role = this.roles().find(item =>

                    item.id.toLowerCase()
                    === operation.request.roleId.toLowerCase()
                );

                return `Atribuir o papel ${role?.displayName ?? operation.request.roleId
                    } ao usuário ${userName}?`;
            }

            case 'REMOVE_USER_ROLE': {

                const role = this.assignedRoles().find(item =>

                    item.id.toLowerCase()
                    === operation.roleId.toLowerCase()
                );

                return `Remover o papel ${role?.displayName ?? operation.roleId
                    } do usuário ${userName}?`;
            }

            case 'SET_PERMISSION_OVERRIDE':

                return `Configurar a exceção ${operation.request.effect
                    } para a permissão ${operation.request.permission
                    } do usuário ${userName}?`;

            default:

                return 'Confirmar operação administrativa?';
        }
    });

    constructor() {

        effect(() => {

            const snapshot = this.session();

            if (
                snapshot
                && !this.sessionService.isCurrent(snapshot)
            ) {

                this.invalidateSession();
            }
        });

        effect(() => {

            if (this.canManageRoles()) {

                this.assignmentForm.enable({
                    emitEvent: false
                });

            } else {

                this.assignmentForm.disable({
                    emitEvent: false
                });
            }

            if (this.canManageOverrides()) {

                this.overrideForm.enable({
                    emitEvent: false
                });

            } else {

                this.overrideForm.disable({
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

        combineLatest([

            this.route.paramMap,

            this.route.data

        ]).pipe(

            takeUntilDestroyed(this.destroyRef)

        ).subscribe(([params, data]) => {

            const tenantId = params.get('tenantId');

            const context: unknown =
                data['authenticationContext'];

            this.initializeContext(
                context,
                tenantId
            );
        });
    }

    reload(): void {

        if (this.interactionLocked()) {
            return;
        }

        const snapshot = this.session();

        if (
            !snapshot
            || !this.sessionService.isCurrent(snapshot)
        ) {

            this.invalidateSession();

            return;
        }

        this.loadPage(
            this.selectedUser()?.id ?? null
        );
    }

    previousPage(): void {

        if (
            this.loading()
            || this.interactionLocked()
            || this.uncertain()
            || !this.hasPreviousPage()
        ) {
            return;
        }

        this.page.update(value => value - 1);

        this.loadPage();
    }

    nextPage(): void {

        if (
            this.loading()
            || this.interactionLocked()
            || this.uncertain()
            || !this.hasNextPage()
        ) {
            return;
        }

        this.page.update(value => value + 1);

        this.loadPage();
    }

    changePageSize(value: string): void {

        if (
            this.loading()
            || this.interactionLocked()
            || this.uncertain()
        ) {
            return;
        }

        const size = Number(value);

        if (
            !Number.isInteger(size)
            || !this.pageSizes.some(item => item === size)
            || size === this.size()
        ) {
            return;
        }

        this.size.set(size);

        this.page.set(0);

        this.loadPage();
    }

    selectUser(userId: string): void {

        if (
            this.loading()
            || this.interactionLocked()
            || this.uncertain()
            || !isAccessUuid(userId)
        ) {
            return;
        }

        const user = this.users().find(item =>

            item.id.toLowerCase()
            === userId.toLowerCase()
        );

        if (!user) {
            return;
        }

        this.operationError.set(null);

        this.success.set(null);

        this.loadUserDetails(user);
    }

    closeDetails(): void {

        if (
            this.interactionLocked()
            || this.uncertain()
        ) {
            return;
        }

        this.clearDetails();

        this.operationError.set(null);

        this.success.set(null);
    }

    reloadDetails(): void {

        if (
            this.loading()
            || this.interactionLocked()
        ) {
            return;
        }

        if (this.uncertain()) {

            this.reload();

            return;
        }

        const user = this.selectedUser();

        if (user) {

            this.loadUserDetails(user);
        }
    }

    canRemoveRole(role: AccessRole): boolean {

        return this.canManageRoles()

            && role.code !== 'TENANT_OWNER'

            && role.tenantId?.toLowerCase()
            === this.tenantId()

            && this.assignedRoles().some(item =>

                item.id.toLowerCase()
                === role.id.toLowerCase()
            );
    }

    prepareAssignment(): void {

        if (!this.canManageRoles()) {
            return;
        }

        this.assignmentForm.markAllAsTouched();

        if (this.assignmentForm.invalid) {
            return;
        }

        const user = this.selectedUser();

        const { roleId } =
            this.assignmentForm.getRawValue();

        const role = this.availableRoles().find(item =>

            item.id.toLowerCase()
            === roleId.toLowerCase()
        );

        if (!user || !role) {

            this.operationError.set(
                'Selecione um papel disponível.'
            );

            return;
        }

        this.prepareOperation({

            type: 'ASSIGN_USER_ROLE',

            userId: user.id,

            request: {

                roleId: role.id
            }
        });
    }

    prepareRemoval(roleId: string): void {

        const user = this.selectedUser();

        const role = this.assignedRoles().find(item =>

            item.id.toLowerCase()
            === roleId.toLowerCase()
        );

        if (
            !user
            || !role
            || !this.canRemoveRole(role)
        ) {
            return;
        }

        this.prepareOperation({

            type: 'REMOVE_USER_ROLE',

            userId: user.id,

            roleId: role.id
        });
    }

    prepareOverride(): void {

        if (!this.canManageOverrides()) {
            return;
        }

        this.overrideForm.markAllAsTouched();

        if (this.overrideForm.invalid) {
            return;
        }

        const user = this.selectedUser();

        const request = this.overrideForm.getRawValue();

        if (
            !user
            || !isTenantPermissionCode(request.permission)
            || !this.permissions().some(
                permission =>
                    permission.code === request.permission
            )
            || (
                request.effect !== 'ALLOW'
                && request.effect !== 'DENY'
            )
        ) {

            this.operationError.set(
                'Selecione uma permissão e um efeito válidos.'
            );

            return;
        }

        const existing =
            this.userPermissions()?.overrides.find(
                override =>
                    override.permissionCode === request.permission
            );

        if (existing?.effect === request.effect) {

            this.operationError.set(
                'A exceção selecionada já está configurada.'
            );

            return;
        }

        this.prepareOperation({

            type: 'SET_PERMISSION_OVERRIDE',

            userId: user.id,

            request
        });
    }

    cancelConfirmation(): void {

        if (this.executing()) {
            return;
        }

        this.confirmation.set(null);
    }

    confirmOperation(): void {

        if (
            this.executing()
            || this.uncertain()
        ) {
            return;
        }

        const snapshot = this.session();

        const confirmation = this.confirmation();

        const user = this.selectedUser();

        if (
            !snapshot
            || !confirmation
            || !user
            || !this.detailsReady()
            || !this.sessionService.isCurrent(snapshot)
            || !this.sessionService.sameSession(
                snapshot,
                confirmation.session
            )
        ) {

            this.confirmation.set(null);

            this.operationError.set(
                'O contexto administrativo foi alterado.'
            );

            return;
        }

        const operation = confirmation.operation;

        if (
            operation.type === 'CREATE_ROLE'
            || operation.type === 'CHANGE_ROLE_PERMISSION'
            || operation.userId.toLowerCase()
            !== user.id.toLowerCase()
        ) {

            this.confirmation.set(null);

            this.operationError.set(
                'Operação incompatível com o usuário selecionado.'
            );

            return;
        }

        if (!this.isOperationAllowed(operation, user)) {

            this.confirmation.set(null);

            this.operationError.set(
                'A operação não está mais disponível.'
            );

            return;
        }

        const revision = ++this.operationRevision;

        const userId = user.id;

        this.executing.set(true);

        this.operationError.set(null);

        this.success.set(null);

        this.operationSubscription =
            this.operationService.execute(

                confirmation,

                snapshot

            ).subscribe({

                next: () => {

                    if (
                        !this.isOperationCurrent(
                            snapshot,
                            revision,
                            userId
                        )
                    ) {
                        return;
                    }

                    this.executing.set(false);

                    this.confirmation.set(null);

                    this.success.set(
                        'Operação realizada com sucesso.'
                    );

                    // Exige uma nova consulta antes de
                    // liberar outras operações de escrita.

                    this.uncertain.set(true);

                    this.loadPage(userId);
                },

                error: (error: unknown) => {

                    if (
                        !this.isOperationCurrent(
                            snapshot,
                            revision,
                            userId
                        )
                    ) {
                        return;
                    }

                    this.executing.set(false);

                    this.confirmation.set(null);

                    this.uncertain.set(

                        this.operationService
                            .isUncertainError(error)
                    );

                    if (this.uncertain()) {

                        this.operationError.set(
                            'Não foi possível confirmar o resultado. '
                            + 'Atualize os dados antes de realizar '
                            + 'outra alteração.'
                        );

                    } else {

                        this.operationError.set(
                            this.resolveError(error)
                        );
                    }
                }
            });
    }

    private initializeContext(
        context: unknown,
        tenantId: string | null
    ): void {

        if (
            (
                context !== 'PLATFORM'
                && context !== 'TENANT'
            )
            || !isAccessUuid(tenantId)
        ) {

            this.invalidateSession();

            return;
        }

        const snapshot = this.sessionService.capture(

            context as AccessAuthenticationContext,

            tenantId
        );

        if (!snapshot) {

            this.invalidateSession();

            return;
        }

        if (
            this.sessionService.sameSession(
                this.session(),
                snapshot
            )
        ) {
            return;
        }

        this.cancelRequests();

        this.resetState();

        this.session.set(snapshot);

        this.loadPage();
    }

    private loadPage(
        preferredUserId: string | null = null
    ): void {

        const snapshot = this.session();

        if (
            !snapshot
            || !this.sessionService.isCurrent(snapshot)
        ) {

            this.invalidateSession();

            return;
        }

        if (this.executing()) {
            return;
        }

        const revision = ++this.pageRevision;

        this.pageSubscription?.unsubscribe();

        this.clearDetails();

        this.loading.set(true);

        this.error.set(null);

        this.pageResponse.set(null);

        this.roles.set([]);

        this.permissions.set([]);

        const pagination = {

            page: this.page(),

            size: this.size()
        };

        this.pageSubscription = forkJoin({

            users: this.query.findTenantUsers(

                snapshot.context,

                pagination
            ),

            roles: this.query.findTenantRoles(
                snapshot.context
            ),

            permissions: this.query.findTenantPermissions(
                snapshot.context
            )

        }).subscribe({

            next: result => {

                if (
                    !this.isPageCurrent(
                        snapshot,
                        revision
                    )
                ) {
                    return;
                }

                if (
                    pagination.page > 0
                    && pagination.page >= result.users.totalPages
                ) {

                    this.page.set(

                        Math.max(
                            0,
                            result.users.totalPages - 1
                        )
                    );

                    this.loadPage(preferredUserId);

                    return;
                }

                this.pageResponse.set(result.users);

                this.roles.set(result.roles);

                this.permissions.set(result.permissions);

                this.loading.set(false);

                if (preferredUserId) {

                    const user = result.users.content.find(
                        item =>

                            item.id.toLowerCase()
                            === preferredUserId.toLowerCase()
                    );

                    if (user) {

                        this.loadUserDetails(user);

                        return;
                    }
                }

                this.uncertain.set(false);

                this.operationError.set(null);
            },

            error: (error: unknown) => {

                if (
                    !this.isPageCurrent(
                        snapshot,
                        revision
                    )
                ) {
                    return;
                }

                this.loading.set(false);

                this.error.set(
                    this.resolveError(error)
                );
            }
        });
    }

    private loadUserDetails(user: AccessUser): void {

        const snapshot = this.session();

        if (
            !snapshot
            || !this.sessionService.isCurrent(snapshot)
        ) {

            this.invalidateSession();

            return;
        }

        this.clearDetails();

        const revision = this.detailRevision;

        this.selectedUser.set(user);

        this.detailLoading.set(true);

        this.detailSubscription = forkJoin({

            roles: this.query.findTenantUserRoles(

                snapshot.context,

                user.id
            ),

            permissions: this.query.findTenantUserPermissions(

                snapshot.context,

                user.id
            )

        }).subscribe({

            next: result => {

                if (
                    !this.isDetailCurrent(
                        snapshot,
                        revision,
                        user.id
                    )
                ) {
                    return;
                }

                this.userRoles.set(result.roles);

                this.userPermissions.set(
                    result.permissions
                );

                this.detailLoading.set(false);

                this.uncertain.set(false);

                this.operationError.set(null);
            },

            error: (error: unknown) => {

                if (
                    !this.isDetailCurrent(
                        snapshot,
                        revision,
                        user.id
                    )
                ) {
                    return;
                }

                this.detailLoading.set(false);

                this.detailError.set(
                    this.resolveError(error)
                );
            }
        });
    }

    private prepareOperation(
        operation: TenantAccessOperation
    ): void {

        const snapshot = this.session();

        if (
            !snapshot
            || this.interactionLocked()
            || this.uncertain()
            || !this.sessionService.isCurrent(snapshot)
        ) {
            return;
        }

        this.operationError.set(null);

        this.success.set(null);

        try {

            this.confirmation.set(

                this.operationService.prepare(
                    snapshot,
                    operation
                )
            );

        } catch {

            this.operationError.set(
                'Não foi possível preparar a operação.'
            );
        }
    }

    private isOperationAllowed(
        operation: TenantAccessOperation,
        user: AccessUser
    ): boolean {

        if (
            user.membershipStatus !== 'ACTIVE'
            || !this.detailsReady()
            || this.loading()
        ) {
            return false;
        }

        switch (operation.type) {

            case 'ASSIGN_USER_ROLE':

                return this.availableRoles().some(role =>

                    role.id.toLowerCase()
                    === operation.request.roleId.toLowerCase()
                );

            case 'REMOVE_USER_ROLE':

                return this.assignedRoles().some(role =>

                    role.id.toLowerCase()
                    === operation.roleId.toLowerCase()

                    && role.code !== 'TENANT_OWNER'

                    && role.tenantId?.toLowerCase()
                    === this.tenantId()
                );

            case 'SET_PERMISSION_OVERRIDE':

                return user.membershipRole !== 'TENANT_OWNER'

                    && !this.assignedRoles().some(
                        role => role.code === 'TENANT_OWNER'
                    )

                    && isTenantPermissionCode(
                        operation.request.permission
                    )

                    && this.permissions().some(
                        permission =>
                            permission.code
                            === operation.request.permission
                    )

                    && (
                        operation.request.effect === 'ALLOW'
                        || operation.request.effect === 'DENY'
                    );

            default:

                return false;
        }
    }

    private isPageCurrent(
        snapshot: TenantAccessSessionSnapshot,
        revision: number
    ): boolean {

        return !this.destroyed

            && revision === this.pageRevision

            && this.sessionService.sameSession(
                snapshot,
                this.session()
            )

            && this.sessionService.isCurrent(snapshot);
    }

    private isDetailCurrent(
        snapshot: TenantAccessSessionSnapshot,
        revision: number,
        userId: string
    ): boolean {

        return !this.destroyed

            && revision === this.detailRevision

            && this.sessionService.sameSession(
                snapshot,
                this.session()
            )

            && this.sessionService.isCurrent(snapshot)

            && this.selectedUser()?.id.toLowerCase()
            === userId.toLowerCase();
    }

    private isOperationCurrent(
        snapshot: TenantAccessSessionSnapshot,
        revision: number,
        userId: string
    ): boolean {

        return !this.destroyed

            && revision === this.operationRevision

            && this.sessionService.sameSession(
                snapshot,
                this.session()
            )

            && this.sessionService.isCurrent(snapshot)

            && this.selectedUser()?.id.toLowerCase()
            === userId.toLowerCase();
    }

    private clearDetails(): void {

        this.detailRevision++;

        this.detailSubscription?.unsubscribe();

        this.detailSubscription = undefined;

        this.selectedUser.set(null);

        this.userRoles.set(null);

        this.userPermissions.set(null);

        this.detailLoading.set(false);

        this.detailError.set(null);

        this.confirmation.set(null);

        this.assignmentForm.reset(
            {
                roleId: ''
            },
            {
                emitEvent: false
            }
        );

        this.overrideForm.reset(
            {
                permission: '',
                effect: 'ALLOW'
            },
            {
                emitEvent: false
            }
        );
    }

    private cancelRequests(): void {

        this.pageRevision++;

        this.detailRevision++;

        this.operationRevision++;

        this.pageSubscription?.unsubscribe();

        this.detailSubscription?.unsubscribe();

        this.operationSubscription?.unsubscribe();

        this.pageSubscription = undefined;

        this.detailSubscription = undefined;

        this.operationSubscription = undefined;
    }

    private resetState(): void {

        this.page.set(0);

        this.size.set(20);

        this.pageResponse.set(null);

        this.roles.set([]);

        this.permissions.set([]);

        this.loading.set(false);

        this.executing.set(false);

        this.uncertain.set(false);

        this.error.set(null);

        this.operationError.set(null);

        this.success.set(null);

        this.clearDetails();
    }

    private invalidateSession(): void {

        this.cancelRequests();

        this.session.set(null);

        this.resetState();

        this.error.set(
            'Sessão administrativa inválida ou sem autorização '
            + 'para acessar este estabelecimento.'
        );
    }

    private resolveError(error: unknown): string {

        if (!(error instanceof HttpErrorResponse)) {

            return 'Não foi possível validar os dados recebidos.';
        }

        switch (error.status) {

            case 0:

                return 'Não foi possível conectar ao servidor.';

            case 400:

                return 'A solicitação contém dados inválidos.';

            case 401:

                return 'Sua sessão expirou. Autentique-se novamente.';

            case 403:

                return 'Você não possui autorização para esta operação.';

            case 404:

                return 'O recurso administrativo não foi encontrado.';

            case 408:

                return 'O tempo limite da solicitação foi excedido.';

            case 409:

                return 'A operação conflita com o estado atual dos dados.';

            case 422:

                return 'A operação não atende às regras de negócio.';

            case 429:

                return 'Muitas solicitações. Aguarde e tente novamente.';

            default:

                if (error.status >= 500) {

                    return 'O servidor está temporariamente indisponível.';
                }

                return 'Não foi possível concluir a solicitação.';
        }
    }
}
