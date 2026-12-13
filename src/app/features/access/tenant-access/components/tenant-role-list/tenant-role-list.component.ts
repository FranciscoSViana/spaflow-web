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
    AccessRole
} from '../../../models/access-role.model';

import {
    AccessPermission
} from '../../../models/access-permission.model';

import {
    AccessRolePermissionsResponse
} from '../../../responses/access-query.response';

import {
    AccessQueryService
} from '../../../services/access-query.service';

import {
    isAccessUuid,
    isTenantPermissionCode,
    normalizeCreateAccessRoleRequest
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
    selector: 'app-tenant-role-list',
    standalone: false,
    templateUrl: './tenant-role-list.component.html',
    styleUrl: './tenant-role-list.component.scss'
})
export class TenantRoleListComponent implements OnInit {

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

    private listSubscription?: Subscription;

    private detailSubscription?: Subscription;

    private operationSubscription?: Subscription;

    private listRevision = 0;

    private detailRevision = 0;

    private operationRevision = 0;

    private destroyed = false;

    private readonly reservedCodes = new Set([
        'TENANT_OWNER',
        'TENANT_ADMIN',
        'TENANT_MANAGER',
        'TENANT_STAFF'
    ]);

    readonly sessionValid = computed(() =>
        this.sessionService.isCurrent(this.session())
    );

    readonly tenantId = computed(() =>
        this.sessionValid()
            ? this.session()?.context.tenantId ?? null
            : null
    );

    readonly roles = signal<readonly AccessRole[]>([]);

    readonly permissions =
        signal<readonly AccessPermission[]>([]);

    readonly selectedRole =
        signal<AccessRole | null>(null);

    readonly rolePermissions =
        signal<AccessRolePermissionsResponse | null>(null);

    readonly loading = signal(false);

    readonly detailLoading = signal(false);

    readonly executing = signal(false);

    readonly uncertain = signal(false);

    readonly catalogReady = signal(false);

    readonly creatingRole = signal(false);

    readonly error = signal<string | null>(null);

    readonly detailError = signal<string | null>(null);

    readonly operationError = signal<string | null>(null);

    readonly success = signal<string | null>(null);

    readonly search = signal('');

    readonly permissionSearch = signal('');

    readonly confirmation =
        signal<TenantAccessOperationConfirmation | null>(null);

    readonly createRoleForm = new FormGroup({

        code: new FormControl('', {
            nonNullable: true,
            validators: [
                Validators.required,
                Validators.maxLength(80)
            ]
        }),

        name: new FormControl('', {
            nonNullable: true,
            validators: [
                Validators.required,
                Validators.maxLength(120)
            ]
        })
    });

    readonly permissionControl = new FormControl('', {
        nonNullable: true,
        validators: [Validators.required]
    });

    readonly interactionLocked = computed(() =>
        this.executing()
        || this.confirmation() !== null
    );

    readonly filteredRoles = computed(() => {

        if (!this.sessionValid()) {
            return [];
        }

        const search = this.search().trim().toLowerCase();

        return this.roles().filter(role =>

            !search

            || role.code.toLowerCase().includes(search)

            || role.displayName.toLowerCase().includes(search)
        );
    });

    readonly assignedPermissions = computed(() =>
        this.rolePermissions()?.permissions ?? []
    );

    readonly assignedPermissionCodes = computed(() =>
        new Set(
            this.assignedPermissions().map(
                permission => permission.code
            )
        )
    );

    readonly availablePermissions = computed(() => {

        const assigned = this.assignedPermissionCodes();

        return this.permissions().filter(permission =>

            permission.scope === 'TENANT'

            && !assigned.has(permission.code)
        );
    });

    readonly filteredAssignedPermissions = computed(() => {

        const search =
            this.permissionSearch().trim().toLowerCase();

        return this.assignedPermissions().filter(permission =>

            !search

            || permission.code.toLowerCase().includes(search)

            || permission.description.toLowerCase().includes(search)
        );
    });

    readonly detailsReady = computed(() => {

        const role = this.selectedRole();

        const response = this.rolePermissions();

        return this.sessionValid()

            && !!role

            && !!response

            && !this.detailLoading()

            && !this.detailError()

            && response.roleId.toLowerCase()
            === role.id.toLowerCase()

            && response.tenantId?.toLowerCase()
            === this.tenantId();
    });

    readonly canCreateRole = computed(() =>

        this.sessionValid()

        && this.catalogReady()

        && !this.loading()

        && !this.detailLoading()

        && !this.interactionLocked()

        && !this.uncertain()
    );

    readonly canChangePermissions = computed(() => {

        const role = this.selectedRole();

        return !!role

            && this.detailsReady()

            && this.catalogReady()

            && !this.loading()

            && !this.creatingRole()

            && !this.interactionLocked()

            && !this.uncertain()

            && this.isEditableRole(role);
    });

    readonly confirmationMessage = computed(() => {

        const operation = this.confirmation()?.operation;

        if (!operation) {
            return '';
        }

        switch (operation.type) {

            case 'CREATE_ROLE':

                return `Criar o papel ${operation.request.name
                    } (${operation.request.code})?`;

            case 'CHANGE_ROLE_PERMISSION': {

                const action = operation.request.enabled
                    ? 'Adicionar'
                    : 'Remover';

                const permission = this.permissions().find(
                    item =>
                        item.code === operation.request.permission
                );

                const role = this.roles().find(
                    item =>
                        item.id.toLowerCase()
                        === operation.roleId.toLowerCase()
                );

                return `${action} a permissão ${permission?.description
                    ?? operation.request.permission
                    } do papel ${role?.displayName ?? operation.roleId
                    }?`;
            }

            default:

                return 'Confirmar alteração administrativa?';
        }
    });

    constructor() {

        effect(() => {

            const snapshot = this.session();

            if (
                snapshot
                && !this.sessionService.isCurrent(snapshot)
            ) {

                untracked(() => this.invalidateSession());
            }
        });

        effect(() => {

            const enabled = this.canCreateRole()
                && this.creatingRole();

            if (enabled) {

                this.createRoleForm.enable({
                    emitEvent: false
                });

            } else {

                this.createRoleForm.disable({
                    emitEvent: false
                });
            }

            if (this.canChangePermissions()) {

                this.permissionControl.enable({
                    emitEvent: false
                });

            } else {

                this.permissionControl.disable({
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

            this.initializeContext(
                data['authenticationContext'],
                params.get('tenantId')
            );
        });
    }

    reload(): void {

        if (this.interactionLocked()) {
            return;
        }

        this.loadCatalog(
            this.selectedRole()?.id ?? null
        );
    }

    changeSearch(value: string): void {

        this.search.set(value);
    }

    changePermissionSearch(value: string): void {

        this.permissionSearch.set(value);
    }

    openCreateRole(): void {

        if (!this.canCreateRole()) {
            return;
        }

        this.clearDetails();

        this.createRoleForm.reset({
            code: '',
            name: ''
        });

        this.operationError.set(null);

        this.success.set(null);

        this.creatingRole.set(true);
    }

    closeCreateRole(): void {

        if (this.interactionLocked()) {
            return;
        }

        this.creatingRole.set(false);

        this.createRoleForm.reset({
            code: '',
            name: ''
        });

        this.operationError.set(null);
    }

    prepareCreateRole(): void {

        if (
            !this.canCreateRole()
            || !this.creatingRole()
        ) {
            return;
        }

        this.createRoleForm.markAllAsTouched();

        if (this.createRoleForm.invalid) {
            return;
        }

        try {

            const request =
                normalizeCreateAccessRoleRequest(
                    this.createRoleForm.getRawValue()
                );

            if (this.reservedCodes.has(request.code)) {

                this.operationError.set(
                    'O código informado é reservado pelo sistema.'
                );

                return;
            }

            if (this.roles().some(
                role =>
                    role.code.toUpperCase() === request.code
            )) {

                this.operationError.set(
                    'Já existe um papel com esse código.'
                );

                return;
            }

            this.prepareOperation({
                type: 'CREATE_ROLE',
                request
            });

        } catch {

            this.operationError.set(
                'Informe um código válido, com 2 a 80 caracteres, '
                + 'e um nome com até 120 caracteres.'
            );
        }
    }

    selectRole(roleId: string): void {

        if (
            !this.sessionValid()
            || !this.catalogReady()
            || this.loading()
            || this.interactionLocked()
            || this.uncertain()
            || !isAccessUuid(roleId)
        ) {
            return;
        }

        const role = this.roles().find(item =>

            item.id.toLowerCase() === roleId.toLowerCase()
        );

        if (!role) {
            return;
        }

        this.closeCreateRole();

        this.success.set(null);

        this.loadRoleDetails(role);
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
    }

    reloadDetails(): void {

        if (this.interactionLocked()) {
            return;
        }

        if (this.uncertain()) {

            this.reload();

            return;
        }

        const role = this.selectedRole();

        if (role) {

            this.loadRoleDetails(role);
        }
    }

    isEditableRole(role: AccessRole): boolean {

        return role.tenantId?.toLowerCase()
            === this.tenantId()

            && !role.protectedRole

            && role.code !== 'TENANT_OWNER';
    }

    prepareAddPermission(): void {

        if (!this.canChangePermissions()) {
            return;
        }

        this.permissionControl.markAsTouched();

        if (this.permissionControl.invalid) {
            return;
        }

        this.preparePermissionChange(
            this.permissionControl.getRawValue(),
            true
        );
    }

    prepareRemovePermission(permissionCode: string): void {

        if (!this.canChangePermissions()) {
            return;
        }

        this.preparePermissionChange(
            permissionCode,
            false
        );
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

        if (
            !snapshot
            || !confirmation
            || !this.sessionService.isCurrent(snapshot)
            || !this.sessionService.sameSession(
                snapshot,
                confirmation.session
            )
        ) {

            this.invalidateSession();

            return;
        }

        if (!this.isOperationAllowed(confirmation.operation)) {

            this.confirmation.set(null);

            this.operationError.set(
                'A operação não está mais disponível.'
            );

            return;
        }

        const operation = confirmation.operation;

        const revision = ++this.operationRevision;

        const preferredRoleId =
            this.selectedRole()?.id ?? null;

        this.executing.set(true);

        this.operationError.set(null);

        this.success.set(null);

        this.operationSubscription =
            this.operationService.execute(
                confirmation,
                snapshot
            ).subscribe({

                next: result => {

                    if (!this.isOperationCurrent(
                        snapshot,
                        revision
                    )) {
                        return;
                    }

                    this.executing.set(false);

                    this.confirmation.set(null);

                    this.creatingRole.set(false);

                    this.createRoleForm.reset({
                        code: '',
                        name: ''
                    });

                    this.success.set(

                        operation.type === 'CREATE_ROLE'

                            ? 'Papel criado com sucesso.'

                            : 'Permissões atualizadas com sucesso.'
                    );

                    this.uncertain.set(true);

                    this.loadCatalog(
                        result.createdRoleId
                        ?? preferredRoleId
                    );
                },

                error: (error: unknown) => {

                    if (!this.isOperationCurrent(
                        snapshot,
                        revision
                    )) {
                        return;
                    }

                    this.executing.set(false);

                    this.confirmation.set(null);

                    const conflict =
                        error instanceof HttpErrorResponse
                        && error.status === 409;

                    this.uncertain.set(

                        conflict

                        || this.operationService
                            .isUncertainError(error)
                    );

                    if (this.uncertain()) {

                        this.operationError.set(

                            conflict

                                ? 'Os dados foram alterados ou existe '
                                + 'um conflito. Atualize o catálogo.'

                                : 'Não foi possível confirmar o resultado. '
                                + 'Atualize os dados antes de tentar '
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
            context,
            tenantId
        );

        if (!snapshot) {

            this.invalidateSession();

            return;
        }

        if (this.sessionService.sameSession(
            snapshot,
            this.session()
        )) {
            return;
        }

        this.cancelRequests();

        this.resetState();

        this.session.set(snapshot);

        this.loadCatalog();
    }

    private loadCatalog(
        preferredRoleId: string | null = null
    ): void {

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

        const revision = ++this.listRevision;

        this.listSubscription?.unsubscribe();

        this.clearDetails();

        this.creatingRole.set(false);

        this.createRoleForm.reset({
            code: '',
            name: ''
        });

        this.loading.set(true);

        this.catalogReady.set(false);

        this.error.set(null);

        this.roles.set([]);

        this.permissions.set([]);

        this.listSubscription = forkJoin({

            roles: this.query.findTenantRoles(
                snapshot.context
            ),

            permissions: this.query.findTenantPermissions(
                snapshot.context
            )

        }).subscribe({

            next: result => {

                if (!this.isListCurrent(
                    snapshot,
                    revision
                )) {
                    return;
                }

                this.roles.set(result.roles);

                this.permissions.set(result.permissions);

                this.loading.set(false);

                this.catalogReady.set(true);

                if (preferredRoleId) {

                    const role = result.roles.find(item =>

                        item.id.toLowerCase()
                        === preferredRoleId.toLowerCase()
                    );

                    if (role) {

                        this.loadRoleDetails(role);

                        return;
                    }
                }

                this.uncertain.set(false);

                this.operationError.set(null);
            },

            error: (error: unknown) => {

                if (!this.isListCurrent(
                    snapshot,
                    revision
                )) {
                    return;
                }

                this.loading.set(false);

                this.catalogReady.set(false);

                this.error.set(
                    this.resolveError(error)
                );
            }
        });
    }

    private loadRoleDetails(role: AccessRole): void {

        const snapshot = this.session();

        if (
            !snapshot
            || !this.sessionService.isCurrent(snapshot)
            || role.tenantId?.toLowerCase()
            !== snapshot.context.tenantId
        ) {

            this.invalidateSession();

            return;
        }

        this.clearDetails();

        const revision = this.detailRevision;

        this.selectedRole.set(role);

        this.detailLoading.set(true);

        this.detailSubscription =
            this.query.findTenantRolePermissions(
                snapshot.context,
                role.id
            ).subscribe({

                next: response => {

                    if (!this.isDetailCurrent(
                        snapshot,
                        revision,
                        role.id
                    )) {
                        return;
                    }

                    this.rolePermissions.set(response);

                    this.detailLoading.set(false);

                    this.uncertain.set(false);

                    this.operationError.set(null);
                },

                error: (error: unknown) => {

                    if (!this.isDetailCurrent(
                        snapshot,
                        revision,
                        role.id
                    )) {
                        return;
                    }

                    this.detailLoading.set(false);

                    this.detailError.set(
                        this.resolveError(error)
                    );
                }
            });
    }

    private preparePermissionChange(
        permissionCode: string,
        enabled: boolean
    ): void {

        const role = this.selectedRole();

        if (
            !role
            || !this.canChangePermissions()
            || !isTenantPermissionCode(permissionCode)
        ) {
            return;
        }

        const permission = this.permissions().find(
            item =>
                item.code === permissionCode
                && item.scope === 'TENANT'
        );

        if (!permission) {

            this.operationError.set(
                'A permissão selecionada não está disponível.'
            );

            return;
        }

        const assigned =
            this.assignedPermissionCodes().has(permissionCode);

        if (assigned === enabled) {

            this.operationError.set(
                'A permissão já possui a configuração solicitada.'
            );

            return;
        }

        this.prepareOperation({

            type: 'CHANGE_ROLE_PERMISSION',

            roleId: role.id,

            request: {
                permission: permissionCode,
                enabled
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
        operation: TenantAccessOperation
    ): boolean {

        if (
            !this.sessionValid()
            || !this.catalogReady()
            || this.loading()
            || this.detailLoading()
            || this.uncertain()
        ) {
            return false;
        }

        switch (operation.type) {

            case 'CREATE_ROLE': {

                if (!this.creatingRole()) {
                    return false;
                }

                try {

                    const request =
                        normalizeCreateAccessRoleRequest(
                            operation.request
                        );

                    return !this.reservedCodes.has(request.code)

                        && !this.roles().some(
                            role =>
                                role.code.toUpperCase()
                                === request.code
                        );

                } catch {

                    return false;
                }
            }

            case 'CHANGE_ROLE_PERMISSION': {

                const role = this.selectedRole();

                if (
                    !role
                    || !this.detailsReady()
                    || !this.isEditableRole(role)
                    || role.id.toLowerCase()
                    !== operation.roleId.toLowerCase()
                    || !isTenantPermissionCode(
                        operation.request.permission
                    )
                ) {
                    return false;
                }

                const permissionExists =
                    this.permissions().some(item =>

                        item.scope === 'TENANT'

                        && item.code
                        === operation.request.permission
                    );

                const assigned =
                    this.assignedPermissionCodes().has(
                        operation.request.permission
                    );

                return permissionExists

                    && assigned !== operation.request.enabled;
            }

            default:

                return false;
        }
    }

    private isListCurrent(
        snapshot: TenantAccessSessionSnapshot,
        revision: number
    ): boolean {

        return !this.destroyed

            && revision === this.listRevision

            && this.sessionService.sameSession(
                snapshot,
                this.session()
            )

            && this.sessionService.isCurrent(snapshot);
    }

    private isDetailCurrent(
        snapshot: TenantAccessSessionSnapshot,
        revision: number,
        roleId: string
    ): boolean {

        return !this.destroyed

            && revision === this.detailRevision

            && this.sessionService.sameSession(
                snapshot,
                this.session()
            )

            && this.sessionService.isCurrent(snapshot)

            && this.selectedRole()?.id.toLowerCase()
            === roleId.toLowerCase();
    }

    private isOperationCurrent(
        snapshot: TenantAccessSessionSnapshot,
        revision: number
    ): boolean {

        return !this.destroyed

            && revision === this.operationRevision

            && this.sessionService.sameSession(
                snapshot,
                this.session()
            )

            && this.sessionService.isCurrent(snapshot);
    }

    private clearDetails(): void {

        this.detailRevision++;

        this.detailSubscription?.unsubscribe();

        this.detailSubscription = undefined;

        this.selectedRole.set(null);

        this.rolePermissions.set(null);

        this.detailLoading.set(false);

        this.detailError.set(null);

        this.permissionSearch.set('');

        this.permissionControl.reset('');

        this.confirmation.set(null);
    }

    private cancelRequests(): void {

        this.listRevision++;

        this.detailRevision++;

        this.operationRevision++;

        this.listSubscription?.unsubscribe();

        this.detailSubscription?.unsubscribe();

        this.operationSubscription?.unsubscribe();

        this.listSubscription = undefined;

        this.detailSubscription = undefined;

        this.operationSubscription = undefined;
    }

    private resetState(): void {

        this.roles.set([]);

        this.permissions.set([]);

        this.catalogReady.set(false);

        this.loading.set(false);

        this.executing.set(false);

        this.uncertain.set(false);

        this.creatingRole.set(false);

        this.error.set(null);

        this.operationError.set(null);

        this.success.set(null);

        this.search.set('');

        this.createRoleForm.reset({
            code: '',
            name: ''
        });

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

                return error.status >= 500

                    ? 'O servidor está temporariamente indisponível.'

                    : 'Não foi possível concluir a solicitação.';
        }
    }
}
