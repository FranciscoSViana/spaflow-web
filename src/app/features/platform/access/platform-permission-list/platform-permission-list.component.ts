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
    Subscription
} from 'rxjs';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    AccessPermission
} from '../../../access/models/access-permission.model';

import {
    AccessQueryService
} from '../../../access/services/access-query.service';

import {
    resolvePlatformHttpError
} from '../../utils/platform-http-error';

import {
    PlatformAccessSessionService,
    PlatformAccessSessionSnapshot
} from '../platform-access-session.service';

@Component({
    selector: 'app-platform-permission-list',
    standalone: false,
    templateUrl: './platform-permission-list.component.html',
    styleUrl: './platform-permission-list.component.scss'
})
export class PlatformPermissionListComponent implements OnInit {

    private readonly query = inject(AccessQueryService);

    private readonly session = inject(PlatformAccessSessionService);

    private readonly destroyRef = inject(DestroyRef);

    private subscription?: Subscription;

    private pageSession: PlatformAccessSessionSnapshot | null = null;

    private initialized = false;

    private revision = 0;

    readonly permissions = signal<readonly AccessPermission[]>([]);

    readonly search = signal('');

    readonly loading = signal(false);

    readonly error = signal<string | null>(null);

    readonly filteredPermissions = computed(() => {

        const term = this.normalizeSearch(this.search());

        if (!term) {
            return this.permissions();
        }

        return this.permissions().filter(permission =>

            this.normalizeSearch(permission.code)
                .includes(term)

            || this.normalizeSearch(permission.description)
                .includes(term)
        );
    });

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

                this.search.set('');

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

        if (!this.sameSession(this.pageSession, snapshot)) {

            this.search.set('');
        }

        this.invalidateOperations();

        this.pageSession = snapshot;

        if (!snapshot) {

            this.error.set(
                'Sessão administrativa indisponível.'
            );

            return;
        }

        const revision = ++this.revision;

        this.loading.set(true);

        this.subscription = this.query
            .findPlatformPermissions(
                this.session.context
            )
            .pipe(
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({

                next: permissions => {

                    if (
                        revision !== this.revision
                        || !this.session.isCurrent(snapshot)
                    ) {
                        return;
                    }

                    this.permissions.set(permissions);

                    this.loading.set(false);
                },

                error: error => {

                    if (
                        revision !== this.revision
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

    changeSearch(value: string): void {

        this.search.set(value.slice(0, 200));
    }

    clearSearch(): void {

        this.search.set('');
    }

    private normalizeSearch(value: string): string {

        return value
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .toLowerCase();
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

        ++this.revision;

        this.subscription?.unsubscribe();

        this.subscription = undefined;

        this.permissions.set([]);

        this.loading.set(false);

        this.error.set(null);
    }
}
