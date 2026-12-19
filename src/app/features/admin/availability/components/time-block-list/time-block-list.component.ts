import { businessRecordLabel } from '../../../../../shared/utils/business-record-number.util';

import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS } from '../../../../../core/auth/constants/tenant-permissions.constants';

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
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    finalize
} from 'rxjs';

import {
    AuthService
} from '../../../../../core/auth/services/auth';

import {
    ProfessionalService
} from '../../../professionals/services/professional.service';

import {
    Professional
} from '../../../professionals/models/professional.model';

import {
    AvailabilityContextService
} from '../../services/availability-context.service';

import {
    TimeBlockService
} from '../../services/time-block.service';

import {
    TimeBlock,
    TIME_BLOCK_STATUS_LABELS,
    resolveTimeBlockStatus,
    canMutateTimeBlock
} from '../../models/time-block.model';

import {
    availabilityLocalDateTimeToInstant,
    instantToAvailabilityLocalDateTime,
    formatAvailabilityInstant
} from '../../utils/availability-date.util';

import {
    AvailabilitySessionSnapshot,
    requireAvailabilitySession,
    assertAvailabilitySession
} from '../../utils/availability-session.util';

import {
    resolveAvailabilityError
} from '../../utils/availability-error.util';

@Component({
    selector: 'app-time-block-list',
    standalone: false,
    providers: [TenantActionAuthorizationService],
    templateUrl: './time-block-list.component.html',
    styleUrl: './time-block-list.component.scss'
})
export class TimeBlockListComponent implements OnInit {
    readonly recordLabel = businessRecordLabel;


    private readonly authorization = inject(TenantActionAuthorizationService);
    private readonly accessRevoked = signal(false);
    
    readonly canAccess = computed(() =>
        !this.accessRevoked() && this.authorization.canExecute([
            TENANT_PERMISSIONS.AVAILABILITY_READ,
            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ])
    );

    readonly canManage = computed(() =>
        this.canAccess() && this.authorization.canExecute([
            TENANT_PERMISSIONS.AVAILABILITY_READ,
            TENANT_PERMISSIONS.PROFESSIONALS_READ,
            TENANT_PERMISSIONS.AVAILABILITY_MANAGE
        ])
    );


    private readonly auth = inject(AuthService);

    private readonly contextService =
        inject(AvailabilityContextService);

    private readonly blockService =
        inject(TimeBlockService);

    private readonly professionalService =
        inject(ProfessionalService);

    private readonly destroyRef = inject(DestroyRef);

    private session: AvailabilitySessionSnapshot | null = null;

    readonly blocks = signal<readonly TimeBlock[]>([]);

    readonly professionals =
        signal<readonly Professional[]>([]);

    readonly selectedProfessional =
        signal<Professional | null>(null);

    readonly timezone = signal('');

    readonly professionalId = signal('');

    readonly from = signal('');

    readonly to = signal('');

    readonly loadingContext = signal(false);

    readonly loadingProfessionals = signal(false);

    readonly loading = signal(false);

    readonly cancelling = signal(false);

    readonly loaded = signal(false);

    readonly error = signal('');

    readonly professionalError = signal('');

    readonly success = signal('');

    readonly selectedCancellation =
        signal<TimeBlock | null>(null);

    readonly professionalPage = signal(0);

    readonly professionalTotalPages = signal(0);

    readonly professionalPageSize = 20;

    readonly statusLabels = TIME_BLOCK_STATUS_LABELS;

    constructor() {
        effect(() => {
            if (!this.canAccess()) {
                this.accessRevoked.set(true);
                this.ensureSession();
            }
            if (!this.canManage()) {
                this.selectedCancellation.set(null);
            }
        });
    }


    ngOnInit(): void {

        try {

            this.session =
                requireAvailabilitySession(this.auth);

        } catch {

            this.invalidateSession();

            return;
        }

        this.loadContext();

        this.loadProfessionals(0);
    }

    busy(): boolean {

        return this.loadingContext()
            || this.loading()
            || this.cancelling();
    }

    loadContext(): void {

        if (
            this.busy()
            || !this.ensureSession()
        ) {
            return;
        }

        this.loadingContext.set(true);

        this.error.set('');

        this.timezone.set('');

        this.blocks.set([]);

        this.loaded.set(false);

        this.contextService.get()
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() =>
                    this.loadingContext.set(false)
                )
            )
            .subscribe({

                next: context => {

                    if (!this.ensureSession()) {
                        return;
                    }

                    try {

                        const now = Date.now();

                        const start =
                            instantToAvailabilityLocalDateTime(
                                new Date(now).toISOString(),
                                context.timezone
                            );

                        const end =
                            instantToAvailabilityLocalDateTime(
                                new Date(
                                    now + 7 * 24 * 60 * 60 * 1000
                                ).toISOString(),
                                context.timezone
                            );

                        this.timezone.set(context.timezone);

                        this.from.set(start);

                        this.to.set(end);

                        this.loadingContext.set(false);

                        this.load();

                    } catch {

                        this.error.set(
                            'Não foi possível preparar o período da consulta.'
                        );
                    }
                },

                error: (error: unknown) => {

                    if (this.ensureSession()) {

                        this.error.set(
                            resolveAvailabilityError(error)
                        );
                    }
                }
            });
    }

    loadProfessionals(page: number): void {

        if (
            this.loadingProfessionals()
            || this.cancelling()
            || !Number.isSafeInteger(page)
            || page < 0
            || !this.ensureSession()
        ) {
            return;
        }

        this.loadingProfessionals.set(true);

        this.professionalError.set('');

        this.professionalService.list({
            page,
            size: this.professionalPageSize
        })
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() =>
                    this.loadingProfessionals.set(false)
                )
            )
            .subscribe({

                next: response => {

                    if (!this.ensureSession()) {
                        return;
                    }

                    this.professionals.set(response.content);

                    this.professionalPage.set(response.number);

                    this.professionalTotalPages.set(
                        response.totalPages
                    );
                },

                error: (error: unknown) => {

                    if (this.ensureSession()) {

                        this.professionalError.set(
                            resolveAvailabilityError(error)
                        );
                    }
                }
            });
    }

    professionalOptions(): readonly Professional[] {

        const selected = this.selectedProfessional();

        const current = this.professionals();

        if (
            selected
            && !current.some(
                item => item.id === selected.id
            )
        ) {

            return [selected, ...current];
        }

        return current;
    }

    previousProfessionalPage(): void {

        if (this.professionalPage() > 0) {

            this.loadProfessionals(
                this.professionalPage() - 1
            );
        }
    }

    nextProfessionalPage(): void {

        const next = this.professionalPage() + 1;

        if (next < this.professionalTotalPages()) {

            this.loadProfessionals(next);
        }
    }

    changeProfessional(value: string): void {

        if (
            this.busy()
            || !this.ensureSession()
        ) {
            return;
        }

        if (value === '') {

            this.professionalId.set('');

            this.selectedProfessional.set(null);

            this.clearResults();

            return;
        }

        const professional =
            this.professionalOptions().find(
                item => item.id === value
            );

        if (!professional) {

            this.error.set('Profissional inválido.');

            return;
        }

        this.professionalId.set(professional.id);

        this.selectedProfessional.set(professional);

        this.clearResults();
    }

    changeFrom(value: string): void {

        if (
            !this.busy()
            && this.ensureSession()
        ) {

            this.from.set(value);

            this.clearResults();
        }
    }

    changeTo(value: string): void {

        if (
            !this.busy()
            && this.ensureSession()
        ) {

            this.to.set(value);

            this.clearResults();
        }
    }

    load(): void {

        if (
            this.busy()
            || !this.timezone()
            || !this.ensureSession()
        ) {
            return;
        }

        this.clearResults();

        this.error.set('');

        let from: string;

        let to: string;

        try {

            from = availabilityLocalDateTimeToInstant(
                this.from(),
                this.timezone()
            );

            to = availabilityLocalDateTimeToInstant(
                this.to(),
                this.timezone()
            );

            if (Date.parse(from) >= Date.parse(to)) {

                throw new Error('Invalid range');
            }

        } catch {

            this.error.set(
                'Informe um período válido, com início anterior ao término.'
            );

            return;
        }

        this.loading.set(true);

        this.blockService.list({

            professionalId:
                this.professionalId() || null,

            from,

            to
        })
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.loading.set(false))
            )
            .subscribe({

                next: blocks => {

                    if (!this.ensureSession()) {
                        return;
                    }

                    this.blocks.set(
                        [...blocks].sort(
                            (first, second) =>
                                Date.parse(first.start)
                                - Date.parse(second.start)
                        )
                    );

                    this.loaded.set(true);
                },

                error: (error: unknown) => {

                    if (this.ensureSession()) {

                        this.error.set(
                            resolveAvailabilityError(error)
                        );
                    }
                }
            });
    }

    formatDate(value: string): string {

        return formatAvailabilityInstant(
            value,
            this.timezone()
        );
    }

    scopeLabel(block: TimeBlock): string {

        if (block.professionalId === null) {

            return 'Estabelecimento — todos os profissionais';
        }

        const professional =
            this.professionalOptions().find(
                item => item.id === block.professionalId
            );

        return professional ? this.recordLabel(professional.recordNumber, professional.fullName)
            : 'Profissional indisponível';
    }

    statusLabel(block: TimeBlock): string {

        return this.statusLabels[
            resolveTimeBlockStatus(block)
        ];
    }

    canMutate(block: TimeBlock): boolean {

        return this.canManage() && canMutateTimeBlock(block);
    }

    requestCancellation(block: TimeBlock): void {

        if (!this.ensureSession() || !this.canManage()) {
            return;
        }

        if (
            this.busy()
            || !this.ensureSession()
        ) {
            return;
        }

        const current = this.blocks().find(
            item => item.id === block.id
        );

        if (
            !current
            || !canMutateTimeBlock(current)
        ) {

            this.error.set(
                'Este bloqueio não pode mais ser cancelado.'
            );

            return;
        }

        this.error.set('');

        this.success.set('');

        this.selectedCancellation.set(current);
    }

    dismissCancellation(): void {

        if (!this.cancelling()) {

            this.selectedCancellation.set(null);
        }
    }

    confirmCancellation(): void {

        if (!this.ensureSession() || !this.canManage()) {
            this.selectedCancellation.set(null);
            return;
        }

        if (
            this.busy()
            || !this.ensureSession()
        ) {
            return;
        }

        const block = this.selectedCancellation();

        if (!block) {
            return;
        }

        if (!canMutateTimeBlock(block)) {

            this.selectedCancellation.set(null);

            this.error.set(
                'O bloqueio já foi iniciado ou encerrado.'
            );

            return;
        }

        this.cancelling.set(true);

        this.error.set('');

        this.success.set('');

        this.blockService.cancel(block.id)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.cancelling.set(false))
            )
            .subscribe({

                next: () => {

                    if (!this.ensureSession()) {
                        return;
                    }

                    this.blocks.update(
                        blocks => blocks.filter(
                            item => item.id !== block.id
                        )
                    );

                    this.selectedCancellation.set(null);

                    this.success.set(
                        'Bloqueio cancelado com sucesso.'
                    );
                },

                error: (error: unknown) => {

                    if (this.ensureSession()) {

                        this.selectedCancellation.set(null);

                        this.error.set(
                            resolveAvailabilityError(error)
                        );
                    }
                }
            });
    }

    private clearResults(): void {

        this.blocks.set([]);

        this.loaded.set(false);

        this.selectedCancellation.set(null);

        this.success.set('');
    }

    private ensureSession(): boolean {

        try {

            if (!this.session) {
                throw new Error('Missing session');
            }

            assertAvailabilitySession(
                this.auth,
                this.session
            );

            if (!this.canAccess()) {
                this.accessRevoked.set(true);
                throw new Error('Permissoes indisponiveis.');
            }

            return true;

        } catch {

            this.invalidateSession();

            return false;
        }
    }

    private invalidateSession(): void {

        this.session = null;

        this.clearResults();

        this.professionals.set([]);

        this.selectedProfessional.set(null);

        this.professionalId.set('');

        this.timezone.set('');

        this.from.set('');

        this.to.set('');

        this.professionalError.set('');

        this.error.set(
            'A sessão administrativa foi alterada. Acesse novamente esta página.'
        );
    }
}
