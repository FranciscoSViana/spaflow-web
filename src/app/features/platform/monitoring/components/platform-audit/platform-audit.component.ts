import { recordIdentityLabel } from '../../../../../shared/utils/record-identity.util';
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
    FormControl,
    FormGroup,
    Validators
} from '@angular/forms';

import {
    HttpErrorResponse
} from '@angular/common/http';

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
    PlatformAuditSource
} from '../../models/platform-audit-event.model';

import {
    PLATFORM_AUDIT_MAX_PAGE,
    PlatformAuditQueryRequest
} from '../../requests/platform-audit-query.request';

import {
    PlatformAuditPageResponse
} from '../../responses/platform-audit-page.response';

import {
    isPlatformAuditQuery
} from '../../validators/platform-monitoring.validator';

import {
    PlatformMonitoringService
} from '../../services/platform-monitoring.service';

@Component({
    selector: 'app-platform-audit',
    standalone: false,
    templateUrl: './platform-audit.component.html',
    styleUrl: './platform-audit.component.scss'
})
export class PlatformAuditComponent {
    readonly identityLabel = recordIdentityLabel;


    private readonly monitoring =
        inject(PlatformMonitoringService);

    private readonly sessions =
        inject(PlatformAccessSessionService);

    private readonly destroyRef =
        inject(DestroyRef);

    private readonly session =
        signal<PlatformAccessSessionSnapshot | null>(null);

    private readonly result =
        signal<PlatformAuditPageResponse | null>(null);

    private readonly appliedQuery =
        signal<PlatformAuditQueryRequest | null>(null);

    private subscription?: Subscription;

    private revision = 0;

    private destroyed = false;

    readonly loading = signal(false);

    readonly error = signal<string | null>(null);

    readonly pageSizes = [10, 20, 50, 100];

    readonly filters = new FormGroup({

        from: new FormControl('', {

            nonNullable: true,

            validators: [
                Validators.required
            ]
        }),

        to: new FormControl('', {

            nonNullable: true,

            validators: [
                Validators.required
            ]
        }),

        source:
            new FormControl<PlatformAuditSource | ''>(
                '',
                {
                    nonNullable: true
                }
            ),

        tenantId: new FormControl('', {

            nonNullable: true,

            validators: [
                Validators.maxLength(36)
            ]
        }),

        actorUserId: new FormControl('', {

            nonNullable: true,

            validators: [
                Validators.maxLength(36)
            ]
        }),

        action: new FormControl('', {

            nonNullable: true,

            validators: [
                Validators.maxLength(100)
            ]
        }),

        size: new FormControl(20, {

            nonNullable: true
        })
    });

    readonly sessionValid = computed(() =>

        this.sessions.isCurrent(
            this.session()
        )
    );

    readonly page = computed(() =>

        this.sessionValid()
            ? this.result()
            : null
    );

    readonly events = computed(() =>

        this.page()?.content ?? []
    );

    readonly canPrevious = computed(() =>

        this.sessionValid()

        && !this.loading()

        && (this.page()?.page ?? 0) > 0
    );

    readonly canNext = computed(() => {

        const page = this.page();

        return this.sessionValid()

            && !this.loading()

            && page !== null

            && page.page < PLATFORM_AUDIT_MAX_PAGE

            && page.page + 1 < page.totalPages;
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

                this.resetForm();

                if (current) {

                    this.applyFilters();
                }
            });
        });

        this.destroyRef.onDestroy(() => {

            this.destroyed = true;

            this.invalidate();
        });
    }

    applyFilters(): void {

        if (
            this.destroyed

            || this.loading()

            || !this.sessionValid()
        ) {

            return;
        }

        this.filters.markAllAsTouched();

        this.error.set(null);

        const query =
            this.buildQuery();

        if (
            this.filters.invalid

            || !query

            || !isPlatformAuditQuery(query)
        ) {

            this.result.set(null);

            this.appliedQuery.set(null);

            this.error.set(
                'Informe um período válido de até 90 dias e filtros válidos.'
            );

            return;
        }

        this.load(query);
    }

    clearFilters(): void {

        if (
            this.destroyed

            || this.loading()

            || !this.sessionValid()
        ) {

            return;
        }

        this.resetForm();

        this.applyFilters();
    }

    reload(): void {

        const query =
            this.appliedQuery();

        if (
            !query

            || this.loading()

            || !this.sessionValid()
        ) {

            return;
        }

        this.load(query);
    }

    previous(): void {

        const query =
            this.appliedQuery();

        if (
            !query

            || !this.canPrevious()
        ) {

            return;
        }

        this.load({

            ...query,

            page: query.page - 1
        });
    }

    next(): void {

        const query =
            this.appliedQuery();

        if (
            !query

            || !this.canNext()
        ) {

            return;
        }

        this.load({

            ...query,

            page: query.page + 1
        });
    }

    private buildQuery():
        PlatformAuditQueryRequest | null {

        const values =
            this.filters.getRawValue();

        const from =
            this.parseLocalDateTime(
                values.from
            );

        const to =
            this.parseLocalDateTime(
                values.to
            );

        if (!from || !to) {

            return null;
        }

        return {

            from,

            to,

            source:
                values.source || undefined,

            tenantId:
                values.tenantId.trim()
                || undefined,

            actorUserId:
                values.actorUserId.trim()
                || undefined,

            action:
                values.action.trim()
                || undefined,

            page: 0,

            size: values.size
        };
    }

    private parseLocalDateTime(
        value: string
    ): string | null {

        if (
            !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
                .test(value)
        ) {

            return null;
        }

        const date =
            new Date(value);

        if (
            !Number.isFinite(
                date.getTime()
            )
        ) {

            return null;
        }

        if (
            this.formatLocalDateTime(date)
            !== value
        ) {

            return null;
        }

        return date.toISOString();
    }

    private formatLocalDateTime(
        date: Date
    ): string {

        const pad = (value: number) =>
            String(value).padStart(2, '0');

        return `${date.getFullYear()}-`

            + `${pad(date.getMonth() + 1)}-`

            + `${pad(date.getDate())}T`

            + `${pad(date.getHours())}:`

            + pad(date.getMinutes());
    }

    private resetForm(): void {

        const now =
            new Date();

        const end =
            new Date(
                Math.ceil(
                    now.getTime() / 60000
                ) * 60000
            );

        const start =
            new Date(
                end.getTime()
                - 7 * 24 * 60 * 60 * 1000
            );

        this.filters.reset({

            from:
                this.formatLocalDateTime(start),

            to:
                this.formatLocalDateTime(end),

            source: '',

            tenantId: '',

            actorUserId: '',

            action: '',

            size: 20
        });
    }

    private load(
        request: PlatformAuditQueryRequest
    ): void {

        const session =
            this.session();

        if (
            this.destroyed

            || !session

            || !this.sessions.isCurrent(session)

            || !isPlatformAuditQuery(request)
        ) {

            return;
        }

        this.subscription?.unsubscribe();

        const revision =
            ++this.revision;

        const query =
            Object.freeze({
                ...request
            });

        this.appliedQuery.set(query);

        this.result.set(null);

        this.error.set(null);

        this.loading.set(true);

        this.subscription = defer(() =>

            this.monitoring.findAuditEvents(query)

        ).pipe(

            timeout({
                first: 15000
            }),

            take(1),

            throwIfEmpty()

        ).subscribe({

            next: response => {

                if (
                    !this.isCurrent(
                        revision,
                        session
                    )
                ) {

                    return;
                }

                this.result.set(response);

                this.loading.set(false);
            },

            error: error => {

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
                    this.resolveError(error)
                );

                this.loading.set(false);
            }
        });
    }

    private resolveError(
        error: unknown
    ): string {

        if (
            error instanceof HttpErrorResponse
        ) {

            switch (error.status) {

                case 400:

                    return 'Os filtros informados são inválidos.';

                case 401:

                    return 'Sua sessão não está disponível.';

                case 403:

                    return 'Você não possui autorização para consultar a auditoria.';

                case 429:

                    return 'Limite de consultas atingido. Tente novamente mais tarde.';
            }
        }

        return 'Não foi possível consultar os eventos de auditoria.';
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

        this.appliedQuery.set(null);

        this.result.set(null);

        this.error.set(null);

        this.loading.set(false);
    }
}
