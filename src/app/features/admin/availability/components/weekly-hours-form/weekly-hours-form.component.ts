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
    ActivatedRoute,
    Router
} from '@angular/router';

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
    isCatalogUuid
} from '../../../catalog/validators/catalog-response.validator';

import {
    WeeklyHoursService
} from '../../services/weekly-hours.service';

import {
    WeeklyHours
} from '../../models/weekly-hours.model';

import {
    AvailabilityDay,
    AVAILABILITY_DAYS,
    AVAILABILITY_DAY_LABELS
} from '../../models/availability-day.model';

import {
    WeeklyHoursRequest
} from '../../requests/weekly-hours.request';

import {
    UpdateWeeklyHoursRequest
} from '../../requests/update-weekly-hours.request';

import {
    availabilityProfessionalValidator,
    availabilityDayValidator,
    availabilityLocalTimeValidator,
    availabilityWeeklyHoursRangeValidator
} from '../../validators/availability-form.validator';

import {
    normalizeAvailabilityLocalTime
} from '../../utils/availability-date.util';

import {
    resolveAvailabilityError
} from '../../utils/availability-error.util';

import {
    AvailabilitySessionSnapshot,
    requireAvailabilitySession,
    assertAvailabilitySession
} from '../../utils/availability-session.util';

@Component({
    selector: 'app-weekly-hours-form',
    standalone: false,
    providers: [TenantActionAuthorizationService],
    templateUrl: './weekly-hours-form.component.html',
    styleUrl: './weekly-hours-form.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class WeeklyHoursFormComponent implements OnInit {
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


    private readonly formBuilder = inject(FormBuilder);

    private readonly route = inject(ActivatedRoute);

    private readonly router = inject(Router);

    private readonly auth = inject(AuthService);

    private readonly service = inject(WeeklyHoursService);

    private readonly professionalService =
        inject(ProfessionalService);

    private readonly destroyRef = inject(DestroyRef);

    private session: AvailabilitySessionSnapshot | null = null;

    private originalProfessionalId: string | null = null;

    readonly days = AVAILABILITY_DAYS;

    readonly dayLabels = AVAILABILITY_DAY_LABELS;

    readonly hoursId = signal<string | null>(null);

    readonly professionals =
        signal<readonly Professional[]>([]);

    readonly professionalPage = signal(0);

    readonly professionalTotalPages = signal(0);

    readonly professionalPageSize = 20;

    readonly loading = signal(false);

    readonly loadingProfessionals = signal(false);

    readonly saving = signal(false);

    readonly ready = signal(false);

    readonly error = signal<string | null>(null);

    readonly professionalError = signal<string | null>(null);

    readonly editing = computed(
        (): boolean => this.hoursId() !== null
    );

    readonly busy = computed(
        (): boolean => this.loading() || this.saving()
    );

    readonly form = this.formBuilder.nonNullable.group({

        professionalId: this.formBuilder.nonNullable.control(
            '',
            {
                validators: [
                    availabilityProfessionalValidator
                ]
            }
        ),

        dayOfWeek:
            this.formBuilder.nonNullable.control<AvailabilityDay>(
                'MONDAY',
                {
                    validators: [
                        availabilityDayValidator
                    ]
                }
            ),

        start: this.formBuilder.nonNullable.control(
            '09:00',
            {
                validators: [
                    availabilityLocalTimeValidator
                ]
            }
        ),

        end: this.formBuilder.nonNullable.control(
            '18:00',
            {
                validators: [
                    availabilityLocalTimeValidator
                ]
            }
        )

    }, {

        validators: [
            availabilityWeeklyHoursRangeValidator()
        ]

    });

    constructor() {
        effect(() => {
            if (!this.canAccess()) {
                this.accessRevoked.set(true);
                this.ensureSession();
            }
        });
    }


    ngOnInit(): void {

        this.form.disable();

        try {

            this.session =
                requireAvailabilitySession(this.auth);

            if (!this.ensureSession()) {
                return;
            }

            const id = this.route.snapshot.paramMap.get('id');

            if (id !== null) {

                if (!isCatalogUuid(id)) {

                    throw new Error(
                        'Identificador de horário inválido.'
                    );
                }

                this.hoursId.set(id.toLowerCase());

                this.load();

                return;
            }

            const professionalId =
                this.route.snapshot.queryParamMap.get(
                    'professionalId'
                );

            if (professionalId !== null) {

                if (!isCatalogUuid(professionalId)) {

                    throw new Error(
                        'Identificador de profissional inválido.'
                    );
                }

                this.loadInitialProfessional(
                    professionalId.toLowerCase()
                );

                return;
            }

            this.enableForm();

            this.loadProfessionals(0);

        } catch {

            this.invalidateForm(
                'Não foi possível inicializar o formulário de horários.'
            );
        }
    }

    load(): void {

        const id = this.hoursId();

        if (
            id === null
            || this.busy()
            || !this.ensureSession()
        ) {
            return;
        }

        this.loading.set(true);

        this.ready.set(false);

        this.error.set(null);

        this.form.disable();

        this.service.get(id).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize((): void => {

                this.loading.set(false);
            })

        ).subscribe({

            next: (hours: WeeklyHours): void => {

                if (!this.ensureSession()) {
                    return;
                }

                this.originalProfessionalId =
                    hours.professionalId;

                this.form.setValue({

                    professionalId:
                        hours.professionalId ?? '',

                    dayOfWeek: hours.dayOfWeek,

                    start: hours.start,

                    end: hours.end

                });

                this.enableForm();
            },

            error: (error: unknown): void => {

                if (!this.ensureSession()) {
                    return;
                }

                this.invalidateForm(
                    resolveAvailabilityError(
                        error,
                        'Não foi possível carregar o horário semanal.'
                    )
                );
            }
        });
    }

    private loadInitialProfessional(id: string): void {

        if (!this.ensureSession()) {
            return;
        }

        this.loading.set(true);

        this.professionalService.get(id).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize((): void => {

                this.loading.set(false);
            })

        ).subscribe({

            next: (professional: Professional): void => {

                if (!this.ensureSession()) {
                    return;
                }

                if (
                    professional.id.toLowerCase() !== id
                    || professional.status !== 'ACTIVE'
                ) {

                    this.invalidateForm(
                        'O profissional selecionado não está disponível.'
                    );

                    return;
                }

                this.professionals.set(
                    Object.freeze([professional])
                );

                this.form.controls.professionalId.setValue(
                    professional.id
                );

                this.enableForm();

                this.loadProfessionals(0);
            },

            error: (error: unknown): void => {

                if (!this.ensureSession()) {
                    return;
                }

                this.invalidateForm(
                    resolveAvailabilityError(
                        error,
                        'Não foi possível carregar o profissional selecionado.'
                    )
                );
            }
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

        this.professionalError.set(null);

        this.professionalService.list({

            page,

            size: this.professionalPageSize

        }).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize((): void => {

                this.loadingProfessionals.set(false);
            })

        ).subscribe({

            next: result => {

                if (!this.ensureSession()) {
                    return;
                }

                const selectedId =
                    this.form.controls.professionalId.value;

                const selected =
                    this.professionals().find(
                        professional =>
                            professional.id === selectedId
                    );

                const content: Professional[] = [
                    ...result.content
                ];

                if (
                    selected !== undefined
                    && !content.some(
                        professional =>
                            professional.id === selected.id
                    )
                ) {

                    content.unshift(selected);
                }

                this.professionals.set(
                    Object.freeze(content)
                );

                this.professionalPage.set(result.number);

                this.professionalTotalPages.set(
                    result.totalPages
                );
            },

            error: (error: unknown): void => {

                if (!this.ensureSession()) {
                    return;
                }

                this.professionalError.set(
                    resolveAvailabilityError(
                        error,
                        'Não foi possível carregar os profissionais.'
                    )
                );
            }
        });
    }

    previousProfessionalPage(): void {

        if (this.professionalPage() > 0) {

            this.loadProfessionals(
                this.professionalPage() - 1
            );
        }
    }

    nextProfessionalPage(): void {

        if (
            this.professionalPage() + 1
            < this.professionalTotalPages()
        ) {

            this.loadProfessionals(
                this.professionalPage() + 1
            );
        }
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

        this.form.markAllAsTouched();

        this.error.set(null);

        if (this.form.invalid) {
            return;
        }

        const value = this.form.getRawValue();

        const professionalId =
            value.professionalId === ''
                ? null
                : value.professionalId;

        const id = this.hoursId();

        if (id !== null) {

            if (
                professionalId
                !== this.originalProfessionalId
            ) {

                this.error.set(
                    'Não é permitido alterar a agenda de um horário existente.'
                );

                return;
            }

        } else if (professionalId !== null) {

            const professional =
                this.professionals().find(
                    item => item.id === professionalId
                );

            if (
                professional === undefined
                || professional.status !== 'ACTIVE'
            ) {

                this.error.set(
                    'Selecione um profissional ativo e válido.'
                );

                return;
            }
        }

        const mutableFields: UpdateWeeklyHoursRequest =
            Object.freeze({

                dayOfWeek: value.dayOfWeek,

                start:
                    normalizeAvailabilityLocalTime(value.start),

                end:
                    normalizeAvailabilityLocalTime(value.end)

            });

        const createRequest: WeeklyHoursRequest =
            Object.freeze({

                professionalId,

                ...mutableFields

            });

        this.saving.set(true);

        this.form.disable();

        const operation = id === null

            ? this.service.create(createRequest)

            : this.service.update(id, mutableFields);

        operation.pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize((): void => {

                this.saving.set(false);

                if (
                    this.ready()
                    && this.ensureSession()
                ) {

                    this.enableForm();
                }
            })

        ).subscribe({

            next: (): void => {

                if (!this.ensureSession()) {
                    return;
                }

                this.ready.set(false);

                void this.router.navigate([
                    '/admin/availability/weekly-hours'
                ]);
            },

            error: (error: unknown): void => {

                if (!this.ensureSession()) {
                    return;
                }

                this.error.set(
                    resolveAvailabilityError(
                        error,
                        'Não foi possível salvar o horário semanal.'
                    )
                );
            }
        });
    }

    cancel(): void {

        if (this.saving()) {
            return;
        }

        void this.router.navigate([
            '/admin/availability/weekly-hours'
        ]);
    }

    private enableForm(): void {

        this.form.enable();

        if (this.editing()) {

            this.form.controls.professionalId.disable();
        }

        this.ready.set(true);
    }

    private ensureSession(): boolean {

        try {

            if (this.session === null) {
                throw new Error('Sessão ausente.');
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

            this.professionals.set([]);

            this.originalProfessionalId = null;

            this.form.reset({

                professionalId: '',

                dayOfWeek: 'MONDAY',

                start: '',

                end: ''

            });

            this.invalidateForm(
                'A sessão administrativa foi alterada. Reabra esta página.'
            );

            return false;
        }
    }

    private invalidateForm(message: string): void {

        this.ready.set(false);

        this.form.disable();

        this.error.set(message);
    }
}
