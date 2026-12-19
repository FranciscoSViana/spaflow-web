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
    FormBuilder
} from '@angular/forms';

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
    Professional
} from '../../../professionals/models/professional.model';

import {
    ProfessionalService
} from '../../../professionals/services/professional.service';

import {
    AvailableSlot
} from '../../models/available-slot.model';

import {
    AVAILABILITY_POLICY
} from '../../models/availability-policy.model';

import {
    AvailableSlotsQueryRequest
} from '../../requests/available-slots-query.request';

import {
    AvailabilityContextService
} from '../../services/availability-context.service';

import {
    AvailableSlotsService
} from '../../services/available-slots.service';

import {
    availabilityRequiredProfessionalValidator,
    availabilityLocalDateValidator,
    availabilityDurationValidator,
    availabilityBufferValidator,
    availabilitySlotStepValidator,
    availabilityOccupiedDurationValidator
} from '../../validators/availability-form.validator';

import {
    currentAvailabilityLocalDate,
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
    selector: 'app-available-slots',
    standalone: false,
    providers: [TenantActionAuthorizationService],
    templateUrl: './available-slots.component.html',
    styleUrl: './available-slots.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class AvailableSlotsComponent implements OnInit {
    readonly recordLabel = businessRecordLabel;


    private readonly authorization = inject(TenantActionAuthorizationService);
    private readonly accessRevoked = signal(false);
    
    readonly canAccess = computed(() =>
        !this.accessRevoked() && this.authorization.canExecute([
            TENANT_PERMISSIONS.AVAILABILITY_READ,
            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ])
    );


    private readonly auth = inject(AuthService);

    private readonly formBuilder = inject(FormBuilder);

    private readonly contextService =
        inject(AvailabilityContextService);

    private readonly professionalService =
        inject(ProfessionalService);

    private readonly slotsService =
        inject(AvailableSlotsService);

    private readonly destroyRef = inject(DestroyRef);

    private session: AvailabilitySessionSnapshot | null = null;

    private readonly sessionInitialized = signal(false);

    private queryRevision = 0;

    readonly policy = AVAILABILITY_POLICY;

    readonly timezone = signal('');

    readonly ready = signal(false);

    readonly loadingContext = signal(false);

    readonly loadingProfessionals = signal(false);

    readonly searching = signal(false);

    readonly searched = signal(false);

    readonly error = signal('');

    readonly professionalError = signal('');

    readonly professionals =
        signal<readonly Professional[]>([]);

    readonly selectedProfessional =
        signal<Professional | null>(null);

    readonly professionalPage = signal(0);

    readonly professionalTotalPages = signal(0);

    readonly professionalPageSize = 20;

    readonly slots =
        signal<readonly AvailableSlot[]>([]);

    readonly lastQuery =
        signal<AvailableSlotsQueryRequest | null>(null);

    readonly slotCount = computed(
        (): number => this.slots().length
    );

    readonly busy = computed(
        (): boolean =>
            this.loadingContext()
            || this.loadingProfessionals()
            || this.searching()
    );

    readonly form = this.formBuilder.nonNullable.group({

        professionalId:
            this.formBuilder.nonNullable.control('', {
                validators: [
                    availabilityRequiredProfessionalValidator
                ]
            }),

        date:
            this.formBuilder.nonNullable.control('', {
                validators: [
                    availabilityLocalDateValidator
                ]
            }),

        durationMinutes:
            this.formBuilder.nonNullable.control(60, {
                validators: [
                    availabilityDurationValidator
                ]
            }),

        bufferBeforeMinutes:
            this.formBuilder.nonNullable.control(0, {
                validators: [
                    availabilityBufferValidator
                ]
            }),

        bufferAfterMinutes:
            this.formBuilder.nonNullable.control(0, {
                validators: [
                    availabilityBufferValidator
                ]
            }),

        stepMinutes:
            this.formBuilder.nonNullable.control<number>(
                AVAILABILITY_POLICY.DEFAULT_SLOT_STEP_MINUTES,
                {
                    validators: [
                        availabilitySlotStepValidator
                    ]
                }
            )

    }, {
        validators: [
            availabilityOccupiedDurationValidator()
        ]
    });

    constructor() {

        effect(() => {

            if (this.sessionInitialized()) {

                this.ensureSession();
            }
        });

        this.form.valueChanges
            .pipe(
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe(() => {

                this.invalidateResults();
            });
    }

    ngOnInit(): void {

        this.form.disable({
            emitEvent: false
        });

        try {

            this.session =
                requireAvailabilitySession(this.auth);

            this.sessionInitialized.set(true);

            this.loadContext();

        } catch {

            this.invalidateSession();
        }
    }

    loadContext(): void {

        if (
            this.loadingContext()
            || this.searching()
            || this.loadingProfessionals()
            || !this.ensureSession()
        ) {

            return;
        }

        this.ready.set(false);

        this.error.set('');

        this.timezone.set('');

        this.invalidateResults();

        this.form.disable({
            emitEvent: false
        });

        this.loadingContext.set(true);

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

                    this.timezone.set(
                        context.timezone
                    );

                    this.form.controls.date.setValue(
                        currentAvailabilityLocalDate(
                            context.timezone
                        ),
                        {
                            emitEvent: false
                        }
                    );

                    this.ready.set(true);

                    this.form.enable({
                        emitEvent: false
                    });

                    this.loadProfessionals(0);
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
            !this.ready()
            || this.loadingProfessionals()
            || this.searching()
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
                            professional =>
                                professional.status === 'ACTIVE'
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
                                professional =>
                                    professional.id === selected.id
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

        const selected =
            this.selectedProfessional();

        const current =
            this.professionals();

        if (
            selected !== null
            && !current.some(
                professional =>
                    professional.id === selected.id
            )
        ) {

            return [selected, ...current];
        }

        return current;
    }

    changeProfessional(value: string): void {

        if (
            !this.ready()
            || this.busy()
            || !this.ensureSession()
        ) {

            return;
        }

        this.error.set('');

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

            this.selectedProfessional.set(null);

            this.form.controls.professionalId
                .setValue('');

            this.error.set(
                'Selecione um profissional válido.'
            );

            return;
        }

        this.selectedProfessional.set(professional);

        this.form.controls.professionalId
            .setValue(professional.id);
    }

    previousProfessionalPage(): void {

        if (this.professionalPage() > 0) {

            this.loadProfessionals(
                this.professionalPage() - 1
            );
        }
    }

    nextProfessionalPage(): void {

        const next =
            this.professionalPage() + 1;

        if (next < this.professionalTotalPages()) {

            this.loadProfessionals(next);
        }
    }

    occupiedMinutes(): number {

        const raw =
            this.form.getRawValue();

        const values = [

            raw.durationMinutes,

            raw.bufferBeforeMinutes,

            raw.bufferAfterMinutes
        ];

        if (
            values.some(
                value =>
                    !Number.isSafeInteger(value)
                    || value < 0
            )
        ) {

            return 0;
        }

        return values.reduce(
            (total, value) => total + value,
            0
        );
    }

    search(): void {

        if (
            !this.ready()
            || this.busy()
            || !this.ensureSession()
        ) {

            return;
        }

        this.error.set('');

        this.invalidateResults();

        this.form.markAllAsTouched();

        if (this.form.invalid) {

            this.error.set(
                'Revise os parâmetros da consulta.'
            );

            return;
        }

        const raw =
            this.form.getRawValue();

        const professional =
            this.selectedProfessional();

        if (
            professional === null
            || professional.id !== raw.professionalId
            || professional.status !== 'ACTIVE'
        ) {

            this.error.set(
                'Selecione um profissional ativo.'
            );

            return;
        }

        const query: AvailableSlotsQueryRequest = {

            professionalId: professional.id,

            date: raw.date,

            durationMinutes: raw.durationMinutes,

            bufferBeforeMinutes: raw.bufferBeforeMinutes,

            bufferAfterMinutes: raw.bufferAfterMinutes,

            stepMinutes: raw.stepMinutes
        };

        const revision = this.queryRevision;

        this.searching.set(true);

        this.form.disable({
            emitEvent: false
        });

        this.slotsService.list(query)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => {

                    this.searching.set(false);

                    if (
                        this.ready()
                        && this.ensureSession()
                    ) {

                        this.form.enable({
                            emitEvent: false
                        });
                    }
                })
            )
            .subscribe({

                next: slots => {

                    if (
                        !this.ensureSession()
                        || revision !== this.queryRevision
                    ) {

                        return;
                    }

                    this.slots.set(slots);

                    this.lastQuery.set(
                        Object.freeze({ ...query })
                    );

                    this.searched.set(true);
                },

                error: (error: unknown) => {

                    if (
                        this.ensureSession()
                        && revision === this.queryRevision
                    ) {

                        this.error.set(
                            resolveAvailabilityError(error)
                        );
                    }
                }
            });
    }

    reset(): void {

        if (
            !this.ready()
            || this.busy()
            || !this.ensureSession()
        ) {

            return;
        }

        this.selectedProfessional.set(null);

        this.error.set('');

        this.form.reset({

            professionalId: '',

            date: currentAvailabilityLocalDate(
                this.timezone()
            ),

            durationMinutes: 60,

            bufferBeforeMinutes: 0,

            bufferAfterMinutes: 0,

            stepMinutes:
                AVAILABILITY_POLICY.DEFAULT_SLOT_STEP_MINUTES
        });

        this.invalidateResults();
    }

    formatSlotInstant(value: string): string {

        return formatAvailabilityInstant(
            value,
            this.timezone()
        );
    }

    private invalidateResults(): void {

        this.queryRevision++;

        this.slots.set([]);

        this.lastQuery.set(null);

        this.searched.set(false);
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

        this.ready.set(false);

        this.timezone.set('');

        this.professionals.set([]);

        this.selectedProfessional.set(null);

        this.professionalPage.set(0);

        this.professionalTotalPages.set(0);

        this.professionalError.set('');

        this.invalidateResults();

        this.form.reset({

            professionalId: '',

            date: '',

            durationMinutes: 60,

            bufferBeforeMinutes: 0,

            bufferAfterMinutes: 0,

            stepMinutes:
                AVAILABILITY_POLICY.DEFAULT_SLOT_STEP_MINUTES

        }, {
            emitEvent: false
        });

        this.form.disable({
            emitEvent: false
        });

        this.error.set(
            'A sessão administrativa foi alterada. Acesse novamente esta página.'
        );
    }
}
