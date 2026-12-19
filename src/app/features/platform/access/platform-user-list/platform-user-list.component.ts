import { businessRecordLabel } from '../../../../shared/utils/business-record-number.util';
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
    Validators
} from '@angular/forms';

import {
    Subscription,
    forkJoin
} from 'rxjs';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    AccessUser
} from '../../../access/models/access-user.model';

import {
    AccessRole
} from '../../../access/models/access-role.model';

import {
    AccessUserPageResponse
} from '../../../access/responses/access-query.response';

import {
    AccessQueryService
} from '../../../access/services/access-query.service';

import {
    AccessManagementService
} from '../../../access/services/access-management.service';

import {
    isAccessUuid
} from '../../../access/validators/access-request.validator';

import {
    resolvePlatformHttpError
} from '../../utils/platform-http-error';

import {
    PlatformAccessSessionService,
    PlatformAccessSessionSnapshot
} from '../platform-access-session.service';

interface RoleAssignmentConfirmation {

    readonly userId: string;

    readonly roleId: string;

    readonly roleName: string;

    readonly session: PlatformAccessSessionSnapshot;
}

@Component({
    selector: 'app-platform-user-list',
    standalone: false,
    templateUrl: './platform-user-list.component.html',
    styleUrl: './platform-user-list.component.scss'
})
export class PlatformUserListComponent implements OnInit {
    readonly userRecordLabel = businessRecordLabel;


    private readonly query = inject(AccessQueryService);

    private readonly management = inject(AccessManagementService);

    private readonly session = inject(PlatformAccessSessionService);

    private readonly destroyRef = inject(DestroyRef);

    private loadSubscription?: Subscription;

    private saveSubscription?: Subscription;

    private pageSession: PlatformAccessSessionSnapshot | null = null;

    private pendingConfirmation: RoleAssignmentConfirmation | null = null;

    private initialized = false;

    private revision = 0;

    readonly page = signal(0);

    readonly size = signal(20);

    readonly pageSizes = [10, 20, 50, 100];

    readonly result = signal<AccessUserPageResponse | null>(null);

    readonly roles = signal<readonly AccessRole[]>([]);

    readonly loading = signal(false);

    readonly saving = signal(false);

    readonly error = signal<string | null>(null);

    readonly success = signal<string | null>(null);

    readonly uncertain = signal(false);

    readonly selectedUser = signal<AccessUser | null>(null);

    readonly confirmation = signal(false);

    readonly roleControl = new FormControl('', {
        nonNullable: true,
        validators: [Validators.required]
    });

    readonly users = computed(() =>
        this.result()?.content ?? []
    );

    readonly assignableRoles = computed(() => {

        const user = this.selectedUser();

        return this.roles().filter(role =>
            role.tenantId === null
            && !role.protectedRole
            && role.code !== 'PLATFORM_OWNER'
            && role.code !== user?.membershipRole
        );
    });

    readonly canPrevious = computed(() =>
        !this.loading()
        && !this.saving()
        && this.page() > 0
    );

    readonly canNext = computed(() =>
        !this.loading()
        && !this.saving()
        && this.page() + 1
        < (this.result()?.totalPages ?? 0)
    );

    constructor() {

        effect(() => {

            const current = this.session.capture();

            untracked(() => {

                if (!this.initialized) {
                    return;
                }

                if (this.sameSession(this.pageSession, current)) {
                    return;
                }

                this.invalidateOperations();

                this.pageSession = current;

                this.page.set(0);

                if (!current) {

                    this.error.set(
                        'Sessão administrativa indisponível.'
                    );

                    return;
                }

                this.load();
            });
        });
    }

    ngOnInit(): void {

        this.pageSession = this.session.capture();

        this.initialized = true;

        this.load();
    }

    load(preserveSuccess = false): void {

        if (this.saving()) {
            return;
        }

        const snapshot = this.session.capture();

        if (!snapshot) {

            this.invalidateOperations();

            this.pageSession = null;

            this.error.set(
                'Sessão administrativa indisponível.'
            );

            return;
        }

        if (!this.sameSession(this.pageSession, snapshot)) {

            this.invalidateOperations();

            this.pageSession = snapshot;

            this.page.set(0);

            preserveSuccess = false;
        }

        this.loadSubscription?.unsubscribe();

        const revision = ++this.revision;

        const requestedPage = this.page();

        const requestedSize = this.size();

        this.loading.set(true);

        this.error.set(null);

        this.result.set(null);

        this.roles.set([]);

        if (!preserveSuccess) {
            this.success.set(null);
        }

        this.closeAssignment();

        this.loadSubscription = forkJoin({

            users: this.query.findPlatformUsers(
                this.session.context,
                {
                    page: requestedPage,
                    size: requestedSize
                }
            ),

            roles: this.query.findPlatformRoles(
                this.session.context
            )

        }).pipe(
            takeUntilDestroyed(this.destroyRef)
        ).subscribe({

            next: response => {

                if (!this.isOperationCurrent(revision, snapshot)) {
                    return;
                }

                const lastPage = Math.max(
                    0,
                    response.users.totalPages - 1
                );

                if (requestedPage > lastPage) {

                    this.loading.set(false);

                    this.page.set(lastPage);

                    this.load(preserveSuccess);

                    return;
                }

                this.result.set(response.users);

                this.roles.set(response.roles);

                this.loading.set(false);

                this.uncertain.set(false);
            },

            error: error => {

                if (!this.isOperationCurrent(revision, snapshot)) {
                    return;
                }

                this.loading.set(false);

                this.error.set(
                    resolvePlatformHttpError(error).message
                );
            }
        });
    }

    previous(): void {

        if (
            !this.canPrevious()
            || !this.session.isCurrent(this.pageSession)
        ) {
            return;
        }

        this.page.update(value => value - 1);

        this.load();
    }

    next(): void {

        if (
            !this.canNext()
            || !this.session.isCurrent(this.pageSession)
        ) {
            return;
        }

        this.page.update(value => value + 1);

        this.load();
    }

    changePageSize(value: string): void {

        const size = Number(value);

        if (
            this.loading()
            || this.saving()
            || !this.pageSizes.includes(size)
            || !this.session.isCurrent(this.pageSession)
        ) {
            return;
        }

        if (size === this.size()) {
            return;
        }

        this.size.set(size);

        this.page.set(0);

        this.load();
    }

    canAssign(user: AccessUser): boolean {

        return this.session.isCurrent(this.pageSession)
            && !this.loading()
            && !this.saving()
            && !this.uncertain()
            && isAccessUuid(user.id)
            && !this.session.isCurrentUser(user.id)
            && user.userStatus === 'ACTIVE'
            && user.membershipStatus === 'ACTIVE'
            && user.emailVerified
            && user.membershipRole !== 'PLATFORM_OWNER';
    }

    openAssignment(user: AccessUser): void {

        const current = this.users().find(item =>
            item.id.toLowerCase() === user.id.toLowerCase()
        );

        if (!current || !this.canAssign(current)) {
            return;
        }

        this.closeAssignment();

        this.selectedUser.set(current);

        this.error.set(null);

        this.success.set(null);
    }

    closeAssignment(): void {

        if (this.saving()) {
            return;
        }

        this.pendingConfirmation = null;

        this.selectedUser.set(null);

        this.confirmation.set(false);

        this.roleControl.enable({
            emitEvent: false
        });

        this.roleControl.reset('', {
            emitEvent: false
        });
    }

    requestConfirmation(): void {

        const user = this.selectedUser();

        const role = this.resolveSelectedRole();

        const snapshot = this.session.capture();

        if (
            !user
            || !role
            || !snapshot
            || !this.canAssign(user)
            || this.roleControl.invalid
            || !this.sameSession(this.pageSession, snapshot)
        ) {

            this.roleControl.markAsTouched();

            return;
        }

        this.pendingConfirmation = {

            userId: user.id,

            roleId: role.id,

            roleName: role.displayName,

            session: snapshot
        };

        this.roleControl.disable({
            emitEvent: false
        });

        this.confirmation.set(true);
    }

    cancelConfirmation(): void {

        if (this.saving()) {
            return;
        }

        this.pendingConfirmation = null;

        this.confirmation.set(false);

        this.roleControl.enable({
            emitEvent: false
        });
    }

    confirmAssignment(): void {

        const user = this.selectedUser();

        const role = this.resolveSelectedRole();

        const pending = this.pendingConfirmation;

        if (
            !user
            || !role
            || !pending
            || !this.confirmation()
            || !this.canAssign(user)
            || !this.session.isCurrent(pending.session)
            || pending.userId !== user.id
            || pending.roleId !== role.id
        ) {
            return;
        }

        this.saving.set(true);

        this.error.set(null);

        this.success.set(null);

        const revision = ++this.revision;

        const snapshot = pending.session;

        this.saveSubscription = this.management
            .assignPlatformUserRole(
                this.session.context,
                pending.userId,
                {
                    roleId: pending.roleId
                }
            )
            .pipe(
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({

                next: () => {

                    if (!this.isOperationCurrent(revision, snapshot)) {
                        return;
                    }

                    this.saving.set(false);

                    this.closeAssignment();

                    this.success.set(
                        'Papel global atualizado com sucesso.'
                    );

                    this.load(true);
                },

                error: error => {

                    if (!this.isOperationCurrent(revision, snapshot)) {
                        return;
                    }

                    this.saving.set(false);

                    if (this.isUncertainError(error)) {

                        this.uncertain.set(true);

                        this.closeAssignment();

                        this.error.set(
                            'Não foi possível confirmar o resultado da alteração. '
                            + 'Atualize os dados antes de realizar outra operação.'
                        );

                        return;
                    }

                    this.cancelConfirmation();

                    this.error.set(
                        resolvePlatformHttpError(error).message
                    );
                }
            });
    }

    selectedRoleName(): string {

        return this.pendingConfirmation?.roleName ?? '';
    }

    private resolveSelectedRole(): AccessRole | undefined {

        const roleId = this.roleControl.getRawValue();

        if (!isAccessUuid(roleId)) {
            return undefined;
        }

        return this.assignableRoles().find(
            role => role.id === roleId
        );
    }

    private sameSession(
        first: PlatformAccessSessionSnapshot | null,
        second: PlatformAccessSessionSnapshot | null
    ): boolean {

        if (!first || !second) {
            return first === second;
        }

        return first.userId === second.userId
            && first.generation === second.generation;
    }

    private isOperationCurrent(
        revision: number,
        snapshot: PlatformAccessSessionSnapshot
    ): boolean {

        return revision === this.revision
            && this.sameSession(this.pageSession, snapshot)
            && this.session.isCurrent(snapshot);
    }

    private isUncertainError(error: unknown): boolean {

        if (!(error instanceof HttpErrorResponse)) {
            return true;
        }

        return error.status === 0
            || error.status === 408
            || error.status >= 500
            || (
                error.status >= 200
                && error.status < 300
            );
    }

    private invalidateOperations(): void {

        ++this.revision;

        this.loadSubscription?.unsubscribe();

        this.saveSubscription?.unsubscribe();

        this.loadSubscription = undefined;

        this.saveSubscription = undefined;

        this.loading.set(false);

        this.saving.set(false);

        this.result.set(null);

        this.roles.set([]);

        this.error.set(null);

        this.success.set(null);

        this.uncertain.set(false);

        this.closeAssignment();
    }
}
