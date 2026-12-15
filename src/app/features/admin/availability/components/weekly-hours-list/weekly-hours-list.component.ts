import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    OnInit,
    computed,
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
    ProfessionalService
} from '../../../professionals/services/professional.service';

import {
    Professional
} from '../../../professionals/models/professional.model';

import {
    WeeklyHoursService
} from '../../services/weekly-hours.service';

import {
    WeeklyHours
} from '../../models/weekly-hours.model';

import {
    AvailabilityDay,
    AVAILABILITY_DAYS,
    AVAILABILITY_DAY_LABELS,
    isAvailabilityDay
} from '../../models/availability-day.model';

import {
    isCatalogUuid
} from '../../../catalog/validators/catalog-response.validator';

import {
    compareAvailabilityLocalTimes
} from '../../utils/availability-date.util';

import {
    resolveAvailabilityError
} from '../../utils/availability-error.util';

@Component({
    selector: 'app-weekly-hours-list',
    standalone: false,
    templateUrl: './weekly-hours-list.component.html',
    styleUrl: './weekly-hours-list.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class WeeklyHoursListComponent implements OnInit {

    private readonly service = inject(WeeklyHoursService);

    private readonly professionalService =
        inject(ProfessionalService);

    private readonly destroyRef = inject(DestroyRef);

    readonly days = AVAILABILITY_DAYS;

    readonly dayLabels = AVAILABILITY_DAY_LABELS;

    readonly hours = signal<readonly WeeklyHours[]>([]);

    readonly professionals =
        signal<readonly Professional[]>([]);

    readonly professionalId = signal<string | null>(null);

    readonly dayFilter = signal<AvailabilityDay | null>(null);

    readonly loading = signal(false);

    readonly loadingProfessionals = signal(false);

    readonly deleting = signal(false);

    readonly loaded = signal(false);

    readonly error = signal<string | null>(null);

    readonly professionalError = signal<string | null>(null);

    readonly success = signal<string | null>(null);

    readonly selectedDeletion =
        signal<WeeklyHours | null>(null);

    readonly professionalPage = signal(0);

    readonly professionalTotalPages = signal(0);

    readonly professionalPageSize = 20;

    readonly busy = computed((): boolean =>

        this.loading() || this.deleting()
    );

    readonly sortedHours = computed(
        (): readonly WeeklyHours[] => {

            return [...this.hours()].sort(

                (first: WeeklyHours, second: WeeklyHours): number => {

                    const dayDifference: number =
                        this.days.indexOf(first.dayOfWeek)
                        - this.days.indexOf(second.dayOfWeek);

                    if (dayDifference !== 0) {
                        return dayDifference;
                    }

                    return compareAvailabilityLocalTimes(
                        first.start,
                        second.start
                    );
                }
            );
        }
    );

    readonly selectedProfessionalName = computed(
        (): string => {

            const id: string | null = this.professionalId();

            if (id === null) {
                return 'Estabelecimento';
            }

            return this.professionals().find(
                professional => professional.id === id
            )?.fullName ?? 'Profissional selecionado';
        }
    );

    ngOnInit(): void {

        this.loadProfessionals(0);

        this.load();
    }

    loadProfessionals(page: number): void {

        if (
            this.loadingProfessionals()
            || !Number.isSafeInteger(page)
            || page < 0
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

                const selectedId = this.professionalId();

                const selected = this.professionals().find(
                    professional => professional.id === selectedId
                );

                const content: Professional[] = [
                    ...result.content
                ];

                if (
                    selected !== undefined
                    && !content.some(
                        professional => professional.id === selected.id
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

    changeProfessional(value: string): void {

        if (this.busy()) {
            return;
        }

        if (
            value !== ''
            && (
                !isCatalogUuid(value)
                || !this.professionals().some(
                    professional => professional.id === value
                )
            )
        ) {
            return;
        }

        this.professionalId.set(
            value === '' ? null : value
        );

        this.selectedDeletion.set(null);

        this.success.set(null);

        this.load();
    }

    changeDay(value: string): void {

        if (this.busy()) {
            return;
        }

        if (
            value !== ''
            && !isAvailabilityDay(value)
        ) {
            return;
        }

        this.dayFilter.set(
            isAvailabilityDay(value) ? value : null
        );

        this.selectedDeletion.set(null);

        this.success.set(null);

        this.load();
    }

    load(): void {

        if (this.busy()) {
            return;
        }

        this.loading.set(true);

        this.loaded.set(false);

        this.error.set(null);

        this.hours.set([]);

        this.selectedDeletion.set(null);

        const professionalId = this.professionalId();

        const day = this.dayFilter();

        this.service.list({

            professionalId,

            ...(day !== null
                ? { dayOfWeek: day }
                : {})

        }).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize((): void => {

                this.loading.set(false);
            })

        ).subscribe({

            next: (result: readonly WeeklyHours[]): void => {

                this.hours.set(result);

                this.loaded.set(true);
            },

            error: (error: unknown): void => {

                this.error.set(
                    resolveAvailabilityError(
                        error,
                        'Não foi possível carregar os horários semanais.'
                    )
                );
            }
        });
    }

    requestDeletion(hours: WeeklyHours): void {

        if (
            this.busy()
            || !this.hours().some(
                item => item.id === hours.id
            )
        ) {
            return;
        }

        this.selectedDeletion.set(hours);

        this.error.set(null);

        this.success.set(null);
    }

    cancelDeletion(): void {

        if (!this.deleting()) {

            this.selectedDeletion.set(null);
        }
    }

    confirmDeletion(): void {

        const selected: WeeklyHours | null =
            this.selectedDeletion();

        if (
            selected === null
            || this.busy()
        ) {
            return;
        }

        this.deleting.set(true);

        this.error.set(null);

        this.success.set(null);

        this.service.delete(selected.id).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize((): void => {

                this.deleting.set(false);
            })

        ).subscribe({

            next: (): void => {

                this.hours.update(
                    current => Object.freeze(
                        current.filter(
                            item => item.id !== selected.id
                        )
                    )
                );

                this.selectedDeletion.set(null);

                this.success.set(
                    'Horário semanal excluído com sucesso.'
                );
            },

            error: (error: unknown): void => {

                this.selectedDeletion.set(null);

                this.error.set(
                    resolveAvailabilityError(
                        error,
                        'Não foi possível excluir o horário semanal.'
                    )
                );
            }
        });
    }
}
