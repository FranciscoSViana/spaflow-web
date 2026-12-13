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
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    Subscription,
    combineLatest
} from 'rxjs';

import {
    AccessPermission
} from '../../../models/access-permission.model';

import {
    AccessQueryService
} from '../../../services/access-query.service';

import {
    isAccessUuid
} from '../../../validators/access-request.validator';

import {
    TenantAccessSessionSnapshot
} from '../../models/tenant-access-session.model';

import {
    TenantAccessSessionService
} from '../../services/tenant-access-session.service';

@Component({
    selector: 'app-tenant-permission-list',
    standalone: false,
    templateUrl: './tenant-permission-list.component.html',
    styleUrl: './tenant-permission-list.component.scss'
})
export class TenantPermissionListComponent implements OnInit {

    private readonly route = inject(ActivatedRoute);

    private readonly destroyRef = inject(DestroyRef);

    private readonly query = inject(AccessQueryService);

    private readonly sessionService = inject(
        TenantAccessSessionService
    );

    private readonly session =
        signal<TenantAccessSessionSnapshot | null>(null);

    private readonly permissions =
        signal<readonly AccessPermission[]>([]);

    private requestSubscription?: Subscription;

    private revision = 0;

    private destroyed = false;

    readonly loading = signal(false);

    readonly loaded = signal(false);

    readonly error = signal<string | null>(null);

    readonly search = signal('');

    readonly selectedGroup = signal('');

    readonly sessionValid = computed(() =>
        this.sessionService.isCurrent(this.session())
    );

    readonly tenantId = computed(() =>
        this.sessionValid()
            ? this.session()?.context.tenantId ?? null
            : null
    );

    readonly totalPermissions = computed(() =>
        this.sessionValid()
            ? this.permissions().length
            : 0
    );

    readonly groups = computed(() => {

        if (!this.sessionValid()) {
            return [];
        }

        const groups = new Set(

            this.permissions().map(
                permission =>
                    this.getPermissionGroup(permission)
            )
        );

        return [...groups].sort(
            (first, second) =>
                first.localeCompare(second, 'pt-BR')
        );
    });

    readonly filteredPermissions = computed(() => {

        if (!this.sessionValid()) {
            return [];
        }

        const search = this.normalizeSearch(
            this.search()
        );

        const group = this.selectedGroup();

        return this.permissions()

            .filter(permission => {

                const matchesGroup =

                    !group

                    || this.getPermissionGroup(permission)
                    === group;

                const matchesSearch =

                    !search

                    || this.normalizeSearch(permission.code)
                        .includes(search)

                    || this.normalizeSearch(permission.description)
                        .includes(search);

                return matchesGroup && matchesSearch;
            })

            .sort(
                (first, second) =>
                    first.code.localeCompare(
                        second.code,
                        'pt-BR'
                    )
            );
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

        this.destroyRef.onDestroy(() => {

            this.destroyed = true;

            this.cancelRequest();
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

        this.loadPermissions();
    }

    changeSearch(value: string): void {

        this.search.set(value);
    }

    changeGroup(value: string): void {

        if (
            value !== ''
            && !this.groups().includes(value)
        ) {
            return;
        }

        this.selectedGroup.set(value);
    }

    clearFilters(): void {

        this.search.set('');

        this.selectedGroup.set('');
    }

    getPermissionGroup(
        permission: AccessPermission
    ): string {

        return permission.code.split('.')[1]
            ?? 'other';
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

        this.cancelRequest();

        this.resetState();

        this.session.set(snapshot);

        this.loadPermissions();
    }

    private loadPermissions(): void {

        const snapshot = this.session();

        if (
            !snapshot
            || !this.sessionService.isCurrent(snapshot)
        ) {

            this.invalidateSession();

            return;
        }

        this.cancelRequest();

        const revision = this.revision;

        this.loading.set(true);

        this.loaded.set(false);

        this.error.set(null);

        this.permissions.set([]);

        this.requestSubscription =
            this.query.findTenantPermissions(
                snapshot.context
            ).subscribe({

                next: permissions => {

                    if (!this.isCurrent(
                        snapshot,
                        revision
                    )) {
                        return;
                    }

                    this.permissions.set(permissions);

                    if (
                        this.selectedGroup()
                        && !this.groups().includes(
                            this.selectedGroup()
                        )
                    ) {

                        this.selectedGroup.set('');
                    }

                    this.loading.set(false);

                    this.loaded.set(true);
                },

                error: (error: unknown) => {

                    if (!this.isCurrent(
                        snapshot,
                        revision
                    )) {
                        return;
                    }

                    this.loading.set(false);

                    this.loaded.set(false);

                    this.error.set(
                        this.resolveError(error)
                    );
                }
            });
    }

    private isCurrent(
        snapshot: TenantAccessSessionSnapshot,
        revision: number
    ): boolean {

        return !this.destroyed

            && revision === this.revision

            && this.sessionService.sameSession(
                snapshot,
                this.session()
            )

            && this.sessionService.isCurrent(snapshot);
    }

    private cancelRequest(): void {

        this.revision++;

        this.requestSubscription?.unsubscribe();

        this.requestSubscription = undefined;
    }

    private resetState(): void {

        this.permissions.set([]);

        this.loading.set(false);

        this.loaded.set(false);

        this.error.set(null);

        this.clearFilters();
    }

    private invalidateSession(): void {

        this.cancelRequest();

        this.session.set(null);

        this.resetState();

        this.error.set(
            'Sessão administrativa inválida ou sem autorização '
            + 'para acessar este estabelecimento.'
        );
    }

    private normalizeSearch(value: string): string {

        return value

            .normalize('NFD')

            .replace(/[\u0300-\u036f]/g, '')

            .trim()

            .toLowerCase();
    }

    private resolveError(error: unknown): string {

        if (!(error instanceof HttpErrorResponse)) {

            return 'Não foi possível validar o catálogo de permissões.';
        }

        switch (error.status) {

            case 0:
                return 'Não foi possível conectar ao servidor.';

            case 400:
                return 'A solicitação contém dados inválidos.';

            case 401:
                return 'Sua sessão expirou. Autentique-se novamente.';

            case 403:
                return 'Você não possui autorização para consultar permissões.';

            case 404:
                return 'O catálogo de permissões não foi encontrado.';

            case 408:
                return 'O tempo limite da consulta foi excedido.';

            case 429:
                return 'Muitas solicitações. Aguarde e tente novamente.';

            default:

                return error.status >= 500

                    ? 'O servidor está temporariamente indisponível.'

                    : 'Não foi possível consultar as permissões.';
        }
    }
}
