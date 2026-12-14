import {
    Component,
    DestroyRef,
    computed,
    effect,
    inject,
    signal,
    untracked
} from '@angular/core';

import {
    Subscription,
    defer,
    take,
    throwIfEmpty,
    timeout
} from 'rxjs';

import {
    PlatformAccessSessionService,
    PlatformAccessSessionSnapshot
} from '../../../access/platform-access-session.service';

import {
    PlatformTenantSummary
} from '../../models/platform-tenant-summary.model';

import {
    PlatformMonitoringService
} from '../../services/platform-monitoring.service';

interface TenantStatusIndicator {

    readonly status:
    'ACTIVE'
    | 'TRIAL'
    | 'SUSPENDED'
    | 'CANCELLED';

    readonly label: string;

    readonly value: number;

    readonly percentage: number;
}

@Component({
    selector: 'app-platform-tenant-summary',
    standalone: false,
    templateUrl: './platform-tenant-summary.component.html',
    styleUrl: './platform-tenant-summary.component.scss'
})
export class PlatformTenantSummaryComponent {

    private readonly monitoring =
        inject(PlatformMonitoringService);

    private readonly sessions =
        inject(PlatformAccessSessionService);

    private readonly destroyRef =
        inject(DestroyRef);

    private readonly session =
        signal<PlatformAccessSessionSnapshot | null>(null);

    private readonly result =
        signal<PlatformTenantSummary | null>(null);

    private subscription?: Subscription;

    private revision = 0;

    private destroyed = false;

    readonly loading = signal(false);

    readonly error = signal<string | null>(null);

    readonly sessionValid = computed(() =>

        this.sessions.isCurrent(
            this.session()
        )
    );

    readonly summary = computed(() =>

        this.sessionValid()
            ? this.result()
            : null
    );

    readonly indicators =
        computed<readonly TenantStatusIndicator[]>(() => {

            const summary = this.summary();

            if (!summary) {
                return [];
            }

            const percentage = (value: number): number =>

                summary.total === 0

                    ? 0

                    : (value / summary.total) * 100;

            return [

                {
                    status: 'ACTIVE',
                    label: 'Ativos',
                    value: summary.active,
                    percentage: percentage(summary.active)
                },

                {
                    status: 'TRIAL',
                    label: 'Em avaliação',
                    value: summary.trial,
                    percentage: percentage(summary.trial)
                },

                {
                    status: 'SUSPENDED',
                    label: 'Suspensos',
                    value: summary.suspended,
                    percentage: percentage(summary.suspended)
                },

                {
                    status: 'CANCELLED',
                    label: 'Cancelados',
                    value: summary.cancelled,
                    percentage: percentage(summary.cancelled)
                }
            ];
        });

    constructor() {

        effect(() => {

            const current =
                this.sessions.capture();

            untracked(() => {

                if (
                    this.destroyed

                    || this.sameSession(
                        this.session(),
                        current
                    )
                ) {

                    return;
                }

                this.invalidate();

                this.session.set(current);

                if (current) {

                    this.load();
                }
            });
        });

        this.destroyRef.onDestroy(() => {

            this.destroyed = true;

            this.invalidate();
        });
    }

    reload(): void {

        if (
            this.destroyed

            || this.loading()

            || !this.sessionValid()
        ) {

            return;
        }

        this.load();
    }

    private load(): void {

        const session =
            this.session();

        if (
            this.destroyed

            || !session

            || !this.sessions.isCurrent(session)
        ) {

            return;
        }

        this.subscription?.unsubscribe();

        const revision =
            ++this.revision;

        this.result.set(null);

        this.error.set(null);

        this.loading.set(true);

        this.subscription = defer(() =>

            this.monitoring.summarizeTenants()

        ).pipe(

            timeout({
                first: 15000
            }),

            take(1),

            throwIfEmpty()

        ).subscribe({

            next: summary => {

                if (
                    !this.isCurrent(
                        revision,
                        session
                    )
                ) {

                    return;
                }

                this.result.set(summary);

                this.loading.set(false);
            },

            error: () => {

                if (
                    !this.isCurrent(
                        revision,
                        session
                    )
                ) {

                    return;
                }

                this.result.set(null);

                this.error.set(
                    'Não foi possível consultar a situação dos estabelecimentos.'
                );

                this.loading.set(false);
            }
        });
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

    private isCurrent(
        revision: number,
        session: PlatformAccessSessionSnapshot
    ): boolean {

        return !this.destroyed

            && revision === this.revision

            && this.sessions.isCurrent(session);
    }

    private invalidate(): void {

        ++this.revision;

        this.subscription?.unsubscribe();

        this.subscription = undefined;

        this.result.set(null);

        this.error.set(null);

        this.loading.set(false);
    }
}
