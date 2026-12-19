import { businessRecordLabel } from '../../../../../shared/utils/business-record-number.util';

import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS } from '../../../../../core/auth/constants/tenant-permissions.constants';

import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    OnInit,
    computed,
    effect,
    inject,
    signal
} from '@angular/core';

import {
    FormBuilder,
    Validators
} from '@angular/forms';

import {
    ActivatedRoute,
    Router
} from '@angular/router';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    finalize,
    forkJoin,
    Observable,
    of
} from 'rxjs';

import {
    AuthService
} from '../../../../../core/auth/services/auth';

import {
    isCatalogUuid
} from '../../../catalog/validators/catalog-response.validator';

import {
    Professional
} from '../../../professionals/models/professional.model';

import {
    ProfessionalService
} from '../../../professionals/services/professional.service';

import {
    AvailabilityContextService
} from '../../services/availability-context.service';

import {
    TimeBlockService
} from '../../services/time-block.service';

import {
    TimeBlock,
    canMutateTimeBlock
} from '../../models/time-block.model';

import {
    AVAILABILITY_POLICY
} from '../../models/availability-policy.model';

import {
    TimeBlockRequest
} from '../../requests/time-block.request';

import {
    UpdateTimeBlockRequest
} from '../../requests/update-time-block.request';

import {
    availabilityProfessionalValidator,
    availabilityBlockReasonValidator
} from '../../validators/availability-form.validator';

import {
    availabilityLocalDateTimeToInstant,
    instantToAvailabilityLocalDateTime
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
    selector: 'app-time-block-form',
    standalone: false,
    providers: [TenantActionAuthorizationService],
    templateUrl: './time-block-form.component.html',
    styleUrl: './time-block-form.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class TimeBlockFormComponent implements OnInit {
    readonly recordLabel = businessRecordLabel;


    private readonly authorization = inject(TenantActionAuthorizationService);
    private readonly accessRevoked = signal(false);
    
    readonly canAccess = computed(() =>
        !this.accessRevoked() && this.authorization.canExecute([
            TENANT_PERMISSIONS.AVAILABILITY_READ,
            TENANT_PERMISSIONS.PROFESSIONALS_READ,
            TENANT_PERMISSIONS.AVAILABILITY_MANAGE
        ])
    );


    private readonly auth = inject(AuthService);

    private readonly formBuilder = inject(FormBuilder);

    private readonly route = inject(ActivatedRoute);

    private readonly router = inject(Router);

    private readonly contextService =
        inject(AvailabilityContextService);

    private readonly blockService =
        inject(TimeBlockService);

    private readonly professionalService =
        inject(ProfessionalService);

    private readonly destroyRef = inject(DestroyRef);

    private session: AvailabilitySessionSnapshot | null = null;

    private originalBlock: TimeBlock | null = null;

    private initialStart = '';

    private initialEnd = '';

    private readonly sessionInitialized = signal(false);

    readonly blockId = signal<string | null>(null);

    readonly timezone = signal('');

    readonly professionals =
        signal<readonly Professional[]>([]);

    readonly selectedProfessional =
        signal<Professional | null>(null);

    readonly professionalPage = signal(0);

    readonly professionalTotalPages = signal(0);

    readonly professionalPageSize = 20;

    readonly loading = signal(false);

    readonly loadingProfessionals = signal(false);

    readonly saving = signal(false);

    readonly ready = signal(false);

    readonly error = signal('');

    readonly professionalError = signal('');

    readonly editing = computed(
        (): boolean => this.blockId() !== null
    );

    readonly busy = computed(
        (): boolean => this.loading() || this.saving()
    );

    readonly maxReasonLength =
        AVAILABILITY_POLICY.MAX_BLOCK_REASON_LENGTH;

    readonly form = this.formBuilder.nonNullable.group({

        professionalId:
            this.formBuilder.nonNullable.control('', {
                validators: [
                    availabilityProfessionalValidator
                ]
            }),

        start:
            this.formBuilder.nonNullable.control('', {
                validators: [
                    Validators.required
                ]
            }),

        end:
            this.formBuilder.nonNullable.control('', {
                validators: [
                    Validators.required
                ]
            }),

        reason:
            this.formBuilder.nonNullable.control('', {
                validators: [
                    availabilityBlockReasonValidator
                ]
            })
    });

    constructor() {

        effect(() => {

            if (this.sessionInitialized()) {

                this.ensureSession();
            }
        });
    }

    ngOnInit(): void {

        this.form.disable();

        try {

            this.session =
                requireAvailabilitySession(this.auth);

            this.sessionInitialized.set(true);

            const id =
                this.route.snapshot.paramMap.get('id');

            const professionalId =
                this.route.snapshot.queryParamMap.get(
                    'professionalId'
                );

            if (
                id !== null
                && !isCatalogUuid(id)
            ) {

                throw new Error(
                    'Identificador de bloqueio inválido.'
                );
            }

            if (
                id === null
                && professionalId !== null
                && !isCatalogUuid(professionalId)
            ) {

                throw new Error(
                    'Identificador de profissional inválido.'
                );
            }

            this.blockId.set(id);

            this.initialize(
                id,
                id === null ? professionalId : null
            );

        } catch {

            this.error.set(
                'Não foi possível inicializar o formulário de bloqueio.'
            );
        }
    }

    private initialize(
        id: string | null,
        professionalId: string | null
    ): void {

        if (!this.ensureSession()) {
            return;
        }

        this.loading.set(true);

        const block$: Observable<TimeBlock | null> =
            id === null
                ? of(null)
                : this.blockService.get(id);

        const professional$: Observable<Professional | null> =
            professionalId === null
                ? of(null)
                : this.professionalService.get(professionalId);

        forkJoin({

            context: this.contextService.get(),

            block: block$,

            professional: professional$

        })
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.loading.set(false))
            )
            .subscribe({

                next: result => {

                    if (!this.ensureSession()) {
                        return;
                    }

                    try {

                        this.timezone.set(
                            result.context.timezone
                        );

                        if (result.block !== null) {

                            this.initializeEdit(
                                result.block
                            );

                        } else {

                            this.initializeCreate(
                                result.professional
                            );
                        }

                        this.ready.set(true);

                        this.enableForm();

                        if (!this.editing()) {

                            this.loadProfessionals(0);
                        }

                    } catch (error: unknown) {

                        this.ready.set(false);

                        this.form.disable();

                        this.error.set(
                            error instanceof Error
                                ? error.message
                                : 'Não foi possível preparar o formulário.'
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

    private initializeCreate(
        professional: Professional | null
    ): void {

        if (
            professional !== null
            && professional.status !== 'ACTIVE'
        ) {

            throw new Error(
                'O profissional selecionado está inativo.'
            );
        }

        this.selectedProfessional.set(professional);

        const now = Date.now();

        const start =
            Math.ceil(
                (now + 60 * 60 * 1000) / 900_000
            ) * 900_000;

        const end = start + 60 * 60 * 1000;

        this.form.reset({

            professionalId: professional?.id ?? '',

            start: instantToAvailabilityLocalDateTime(
                new Date(start).toISOString(),
                this.timezone()
            ),

            end: instantToAvailabilityLocalDateTime(
                new Date(end).toISOString(),
                this.timezone()
            ),

            reason: ''
        });
    }

    private initializeEdit(block: TimeBlock): void {

        if (!canMutateTimeBlock(block)) {

            throw new Error(
                'Bloqueios iniciados, encerrados ou cancelados não podem ser editados.'
            );
        }

        this.originalBlock = block;

        this.initialStart =
            instantToAvailabilityLocalDateTime(
                block.start,
                this.timezone()
            );

        this.initialEnd =
            instantToAvailabilityLocalDateTime(
                block.end,
                this.timezone()
            );

        this.form.reset({

            professionalId: block.professionalId ?? '',

            start: this.initialStart,

            end: this.initialEnd,

            reason: block.reason ?? ''
        });
    }

    loadProfessionals(page: number): void {

        if (
            this.editing()
            || this.loadingProfessionals()
            || this.saving()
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

                    this.professionals.set(
                        response.content.filter(
                            item => item.status === 'ACTIVE'
                        )
                    );

                    this.professionalPage.set(
                        response.number
                    );

                    this.professionalTotalPages.set(
                        response.totalPages
                    );

                    const selected =
                        this.selectedProfessional();

                    if (selected !== null) {

                        const refreshed =
                            response.content.find(
                                item => item.id === selected.id
                            );

                        if (refreshed) {

                            if (refreshed.status !== 'ACTIVE') {

                                this.selectedProfessional.set(null);

                                this.form.controls.professionalId
                                    .setValue('');

                                this.professionalError.set(
                                    'O profissional selecionado não está mais ativo.'
                                );

                            } else {

                                this.selectedProfessional.set(
                                    refreshed
                                );
                            }
                        }
                    }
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
            selected !== null
            && !current.some(
                item => item.id === selected.id
            )
        ) {

            return [selected, ...current];
        }

        return current;
    }

    changeProfessional(value: string): void {

        if (
            this.editing()
            || this.busy()
            || !this.ready()
            || !this.ensureSession()
        ) {

            return;
        }

        if (value === '') {

            this.selectedProfessional.set(null);

            this.form.controls.professionalId
                .setValue('');

            return;
        }

        const professional =
            this.professionalOptions().find(
                item =>
                    item.id === value
                    && item.status === 'ACTIVE'
            );

        if (!professional) {

            this.form.controls.professionalId.setValue(
                this.selectedProfessional()?.id ?? ''
            );

            this.error.set('Profissional inválido.');

            return;
        }

        this.selectedProfessional.set(professional);

        this.form.controls.professionalId.setValue(
            professional.id
        );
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

    scopeLabel(): string {

        if (this.editing()) {

            return this.originalBlock?.professionalId
                ? 'Bloqueio individual'
                : 'Estabelecimento — todos os profissionais';
        }

        return this.selectedProfessional()?.fullName
            ?? 'Estabelecimento — todos os profissionais';
    }

    save(): void {

        if (
            !this.ready()
            || this.busy()
            || this.loadingProfessionals()
            || !this.ensureSession()
        ) {

            return;
        }

        this.error.set('');

        this.form.markAllAsTouched();

        if (this.form.invalid) {

            this.error.set(
                'Revise os campos obrigatórios.'
            );

            return;
        }

        if (
            this.originalBlock !== null
            && !canMutateTimeBlock(this.originalBlock)
        ) {

            this.ready.set(false);

            this.form.disable();

            this.error.set(
                'Este bloqueio não pode mais ser editado.'
            );

            return;
        }

        const raw = this.form.getRawValue();

        const professionalId =
            raw.professionalId || null;

        if (this.editing()) {

            if (
                this.originalBlock === null
                || professionalId !==
                this.originalBlock.professionalId
            ) {

                this.error.set(
                    'Não é permitido alterar o escopo do bloqueio.'
                );

                return;
            }

        } else if (
            professionalId !== null
            && (
                this.selectedProfessional()?.id !== professionalId
                || this.selectedProfessional()?.status !== 'ACTIVE'
            )
        ) {

            this.error.set(
                'Selecione um profissional válido.'
            );

            return;
        }

        let start: string;

        let end: string;

        try {

            start =
                this.originalBlock !== null
                    && raw.start === this.initialStart

                    ? this.originalBlock.start

                    : availabilityLocalDateTimeToInstant(
                        raw.start,
                        this.timezone()
                    );

            end =
                this.originalBlock !== null
                    && raw.end === this.initialEnd

                    ? this.originalBlock.end

                    : availabilityLocalDateTimeToInstant(
                        raw.end,
                        this.timezone()
                    );

            if (Date.parse(start) >= Date.parse(end)) {

                throw new Error('Invalid range');
            }

            if (Date.parse(start) <= Date.now()) {

                this.error.set(
                    'O início do bloqueio deve estar no futuro.'
                );

                return;
            }

        } catch {

            this.error.set(
                'Informe datas válidas, com início anterior ao término e horários existentes no fuso do estabelecimento.'
            );

            return;
        }

        const reason = raw.reason.trim() || null;

        const payload: UpdateTimeBlockRequest = {

            start,

            end,

            reason
        };

        const id = this.blockId();

        let operation$: Observable<TimeBlock>;

        if (id !== null) {

            operation$ =
                this.blockService.update(
                    id,
                    payload
                );

        } else {

            const request: TimeBlockRequest = {

                professionalId,

                ...payload
            };

            operation$ =
                this.blockService.create(request);
        }

        this.saving.set(true);

        this.form.disable();

        operation$
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => {

                    this.saving.set(false);

                    if (
                        this.ready()
                        && this.ensureSession()
                    ) {

                        this.enableForm();
                    }
                })
            )
            .subscribe({

                next: () => {

                    if (!this.ensureSession()) {
                        return;
                    }

                    this.ready.set(false);

                    this.form.disable();

                    void this.router.navigate([
                        '/admin/availability/blocks'
                    ]);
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

    cancel(): void {

        if (!this.saving()) {

            void this.router.navigate([
                '/admin/availability/blocks'
            ]);
        }
    }

    private enableForm(): void {

        this.form.enable();

        if (this.editing()) {

            this.form.controls.professionalId.disable();
        }
    }

    private ensureSession(): boolean {

        try {

            if (this.session === null) {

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

        this.sessionInitialized.set(false);

        this.originalBlock = null;

        this.initialStart = '';

        this.initialEnd = '';

        this.ready.set(false);

        this.timezone.set('');

        this.professionals.set([]);

        this.selectedProfessional.set(null);

        this.professionalError.set('');

        this.form.reset({

            professionalId: '',

            start: '',

            end: '',

            reason: ''
        });

        this.form.disable();

        this.error.set(
            'A sessão administrativa foi alterada. Acesse novamente esta página.'
        );
    }
}
