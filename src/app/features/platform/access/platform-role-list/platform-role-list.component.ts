import {
    Component,
    DestroyRef,
    OnInit,
    effect,
    inject,
    signal,
    untracked
} from '@angular/core';

import {
    Subscription
} from 'rxjs';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    AccessRole
} from '../../../access/models/access-role.model';

import {
    AccessRolePermissionsResponse
} from '../../../access/responses/access-query.response';

import {
    AccessQueryService
} from '../../../access/services/access-query.service';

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

@Component({
    selector: 'app-platform-role-list',
    standalone: false,
    templateUrl: './platform-role-list.component.html',
    styleUrl: './platform-role-list.component.scss'
})
export class PlatformRoleListComponent implements OnInit {

    private readonly query = inject(AccessQueryService);

    private readonly session = inject(PlatformAccessSessionService);

    private readonly destroyRef = inject(DestroyRef);

    private listSubscription?: Subscription;

    private detailSubscription?: Subscription;

    private pageSession: PlatformAccessSessionSnapshot | null = null;

    private initialized = false;

    private listRevision = 0;

    private detailRevision = 0;

    readonly roles = signal<readonly AccessRole[]>([]);

    readonly selectedRole = signal<AccessRole | null>(null);

    readonly detail = signal<AccessRolePermissionsResponse | null>(null);

    readonly loading = signal(false);

    readonly detailLoading = signal(false);

    readonly error = signal<string | null>(null);

    readonly detailError = signal<string | null>(null);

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

    load(): void {

        const snapshot = this.session.capture();

        this.invalidateOperations();

        this.pageSession = snapshot;

        if (!snapshot) {

            this.error.set(
                'Sessão administrativa indisponível.'
            );

            return;
        }

        const revision = ++this.listRevision;

        this.loading.set(true);

        this.listSubscription = this.query
            .findPlatformRoles(this.session.context)
            .pipe(
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({

                next: roles => {

                    if (
                        revision !== this.listRevision
                        || !this.session.isCurrent(snapshot)
                    ) {
                        return;
                    }

                    this.roles.set(roles);

                    this.loading.set(false);
                },

                error: error => {

                    if (
                        revision !== this.listRevision
                        || !this.session.isCurrent(snapshot)
                    ) {
                        return;
                    }

                    this.loading.set(false);

                    this.error.set(
                        resolvePlatformHttpError(error).message
                    );
                }
            });
    }

    selectRole(role: AccessRole): void {

        if (
            this.loading()
            || !isAccessUuid(role.id)
            || !this.session.isCurrent(this.pageSession)
        ) {
            return;
        }

        const current = this.roles().find(item =>
            item.id === role.id
            && item.tenantId === null
        );

        if (!current) {
            return;
        }

        const snapshot = this.session.capture();

        if (!snapshot) {
            return;
        }

        this.closeDetail();

        const revision = ++this.detailRevision;

        this.selectedRole.set(current);

        this.detailLoading.set(true);

        this.detailSubscription = this.query
            .findPlatformRolePermissions(
                this.session.context,
                current.id
            )
            .pipe(
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({

                next: response => {

                    if (
                        revision !== this.detailRevision
                        || !this.session.isCurrent(snapshot)
                        || this.selectedRole()?.id !== current.id
                    ) {
                        return;
                    }

                    this.detail.set(response);

                    this.detailLoading.set(false);
                },

                error: error => {

                    if (
                        revision !== this.detailRevision
                        || !this.session.isCurrent(snapshot)
                    ) {
                        return;
                    }

                    this.detailLoading.set(false);

                    this.detailError.set(
                        resolvePlatformHttpError(error).message
                    );
                }
            });
    }

    reloadDetail(): void {

        const role = this.selectedRole();

        if (role) {
            this.selectRole(role);
        }
    }

    closeDetail(): void {

        ++this.detailRevision;

        this.detailSubscription?.unsubscribe();

        this.detailSubscription = undefined;

        this.selectedRole.set(null);

        this.detail.set(null);

        this.detailError.set(null);

        this.detailLoading.set(false);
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

    private invalidateOperations(): void {

        ++this.listRevision;

        this.listSubscription?.unsubscribe();

        this.listSubscription = undefined;

        this.roles.set([]);

        this.loading.set(false);

        this.error.set(null);

        this.closeDetail();
    }
}
