import { businessRecordLabel } from '../../../../../shared/utils/business-record-number.util';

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
    FormBuilder,
    Validators
} from '@angular/forms';

import {
    Router
} from '@angular/router';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    Observable,
    Subscription,
    finalize,
    take
} from 'rxjs';

import {
    AuthService
} from '../../../../../core/auth/services/auth';

import {
    TenantActionAuthorizationService
} from '../../../../../core/auth/services/tenant-action-authorization.service';

import {
    SpaService
} from '../../../catalog/models/spa-service.model';

import {
    Professional
} from '../../../professionals/models/professional.model';

import {
    AvailableSlot
} from '../../../availability/models/available-slot.model';

import {
    formatAvailabilityInstant
} from '../../../availability/utils/availability-date.util';

import {
    BookingCustomerOption
} from '../../models/booking-customer-option.model';

import {
    BookingServiceConfiguration
} from '../../models/booking-service-configuration.model';

import {
    BookingCustomerSearchService
} from '../../services/booking-customer-search.service';

import {
    BookingCreationContextService
} from '../../services/booking-creation-context.service';

import {
    BookingService
} from '../../services/booking.service';

import {
    BOOKING_CREATION_PERMISSIONS
} from '../../constants/booking-creation-permissions.constants';

import {
    BookingCreationAttempt,
    prepareBookingCreationAttempt
} from '../../utils/booking-creation.util';

import {
    requireBookingSession,
    assertBookingSession
} from '../../utils/booking-session.util';

import {
    formatBookingPrice
} from '../../utils/booking-list.util';

@Component({

    selector: 'app-booking-create',

    standalone: false,

    templateUrl: './booking-create.component.html',

    styleUrls: ['./booking-create.component.scss'],

    changeDetection: ChangeDetectionStrategy.OnPush,

    providers: [

        TenantActionAuthorizationService,

        BookingCreationContextService
    ]
})
export class BookingCreateComponent implements OnInit {
    readonly recordLabel = businessRecordLabel;


    private readonly auth = inject(AuthService);

    private readonly authorization =
        inject(TenantActionAuthorizationService);

    private readonly context =
        inject(BookingCreationContextService);

    private readonly customerSearch =
        inject(BookingCustomerSearchService);

    private readonly bookingService =
        inject(BookingService);

    private readonly router = inject(Router);

    private readonly destroyRef = inject(DestroyRef);

    private readonly fb = inject(FormBuilder);

    private lookupSubscription: Subscription | null = null;

    private slotsSubscription: Subscription | null = null;

    private attempt: BookingCreationAttempt | null = null;

    readonly authorized = computed(() =>
        this.authorization.canExecute(
            BOOKING_CREATION_PERMISSIONS
        )
    );

    readonly form = this.fb.nonNullable.group({

        customerId: ['', Validators.required],

        serviceId: ['', Validators.required],

        professionalId: ['', Validators.required],

        date: ['', Validators.required],

        start: ['', Validators.required],

        customerMessage: [
            '',
            Validators.maxLength(1000)
        ]
    });

    readonly customerTerm =
        this.fb.nonNullable.control(
            '',
            Validators.maxLength(150)
        );

    readonly customers =
        signal<readonly BookingCustomerOption[]>([]);

    readonly services =
        signal<readonly SpaService[]>([]);

    readonly professionals =
        signal<readonly Professional[]>([]);

    readonly selectedCustomer =
        signal<BookingCustomerOption | null>(null);

    readonly selectedService =
        signal<SpaService | null>(null);

    readonly selectedProfessional =
        signal<Professional | null>(null);

    readonly configuration =
        signal<BookingServiceConfiguration | null>(null);

    readonly slots =
        signal<readonly AvailableSlot[]>([]);

    readonly timezone = signal('');

    readonly loading = signal(false);

    readonly loadingSlots = signal(false);

    readonly submitting = signal(false);

    readonly unresolved = signal(false);

    readonly completedId = signal<string | null>(null);

    readonly error = signal('');

    readonly customerPage = signal(0);

    readonly servicePage = signal(0);

    readonly professionalPage = signal(0);

    readonly customerLast = signal(true);

    readonly serviceLast = signal(true);

    readonly professionalLast = signal(true);

    readonly formatPrice = formatBookingPrice;

    ngOnInit(): void {

        this.form.valueChanges.pipe(

            takeUntilDestroyed(this.destroyRef)

        ).subscribe(() => {

            // As mudanças de seleção invalidam os horários
            // por meio dos respectivos métodos abaixo.
        });

        this.runLookup(
            this.context.timezone(),
            timezone => this.timezone.set(timezone)
        );
    }

    private canEdit(): boolean {

        return this.authorized()
            && !this.submitting()
            && !this.unresolved()
            && this.completedId() === null;
    }

    private runLookup<T>(
        source: Observable<T>,
        accept: (value: T) => void
    ): void {

        if (!this.canEdit()) {
            return;
        }

        this.lookupSubscription?.unsubscribe();

        this.error.set('');

        this.loading.set(true);

        this.lookupSubscription = source.pipe(

            take(1),

            takeUntilDestroyed(this.destroyRef),

            finalize(() => this.loading.set(false))

        ).subscribe({

            next: result => {

                if (this.canEdit()) {
                    accept(result);
                }
            },

            error: () => {

                this.error.set(
                    'Não foi possível concluir a consulta.'
                );
            }
        });
    }

    searchCustomers(page: number = 0): void {

        if (
            !this.canEdit()
            || this.customerTerm.invalid
            || page < 0
        ) {
            return;
        }

        this.customers.set([]);

        this.runLookup(

            this.customerSearch.search(
                this.customerTerm.value,
                page,
                20
            ),

            result => {

                this.customers.set(result.content);

                this.customerPage.set(result.number);

                this.customerLast.set(result.last);
            }
        );
    }

    loadServices(page: number = 0): void {

        if (!this.canEdit() || page < 0) {
            return;
        }

        this.services.set([]);

        this.runLookup(

            this.context.services(page),

            result => {

                this.services.set(
                    result.content.filter(
                        service => service.status === 'ACTIVE'
                    )
                );

                this.servicePage.set(result.number);

                this.serviceLast.set(result.last);
            }
        );
    }

    loadProfessionals(page: number = 0): void {

        if (!this.canEdit() || page < 0) {
            return;
        }

        this.professionals.set([]);

        this.runLookup(

            this.context.professionalPage(page),

            result => {

                this.professionals.set(
                    result.content.filter(
                        professional =>
                            professional.status === 'ACTIVE'
                    )
                );

                this.professionalPage.set(result.number);

                this.professionalLast.set(result.last);
            }
        );
    }

    selectCustomer(
        customer: BookingCustomerOption
    ): void {

        if (!this.canEdit()) {
            return;
        }

        this.selectedCustomer.set(customer);

        this.form.controls.customerId.setValue(
            customer.id
        );
    }

    selectService(service: SpaService): void {

        if (!this.canEdit()) {
            return;
        }

        this.selectedService.set(service);

        this.form.controls.serviceId.setValue(
            service.id
        );

        this.invalidateSlots();
    }

    selectProfessional(
        professional: Professional
    ): void {

        if (!this.canEdit()) {
            return;
        }

        this.selectedProfessional.set(professional);

        this.form.controls.professionalId.setValue(
            professional.id
        );

        this.invalidateSlots();
    }

    invalidateSlots(): void {

        if (!this.canEdit()) {
            return;
        }

        this.slotsSubscription?.unsubscribe();

        this.slots.set([]);

        this.configuration.set(null);

        this.form.controls.start.setValue('');
    }

    loadSlots(): void {

        if (!this.canEdit()) {
            return;
        }

        this.invalidateSlots();

        const value = this.form.getRawValue();

        if (
            !value.serviceId
            || !value.professionalId
            || !value.date
            || !this.timezone()
        ) {
            this.error.set(
                'Selecione serviço, profissional e data.'
            );

            return;
        }

        this.error.set('');

        this.loadingSlots.set(true);

        this.slotsSubscription =
            this.context.availableSlots(

                value.serviceId,

                value.professionalId,

                value.date

            ).pipe(

                take(1),

                takeUntilDestroyed(this.destroyRef),

                finalize(() =>
                    this.loadingSlots.set(false)
                )

            ).subscribe({

                next: result => {

                    const current =
                        this.form.getRawValue();

                    if (
                        !this.canEdit()
                        || current.serviceId !== value.serviceId
                        || current.professionalId !== value.professionalId
                        || current.date !== value.date
                    ) {
                        return;
                    }

                    this.configuration.set(
                        result.configuration
                    );

                    this.slots.set(
                        result.slots.filter(
                            slot =>
                                Date.parse(slot.start) > Date.now()
                        )
                    );
                },

                error: () => {

                    this.error.set(
                        'Não foi possível consultar horários. ' +
                        'Verifique o vínculo do profissional com o serviço.'
                    );
                }
            });
    }

    selectSlot(slot: AvailableSlot): void {

        if (
            !this.canEdit()
            || !this.slots().some(
                item => item.start === slot.start
            )
        ) {
            return;
        }

        this.form.controls.start.setValue(slot.start);
    }

    formatSlot(value: string): string {

        return formatAvailabilityInstant(
            value,
            this.timezone()
        );
    }

    submit(): void {

        if (
            !this.authorized()
            || this.submitting()
            || this.completedId() !== null
        ) {
            return;
        }

        if (this.attempt === null) {

            this.form.markAllAsTouched();

            const value = this.form.getRawValue();

            if (
                this.form.invalid
                || !this.configuration()
                || !this.slots().some(
                    slot => slot.start === value.start
                )
                || Date.parse(value.start) <= Date.now()
            ) {
                this.error.set(
                    'Revise os dados e selecione um horário válido.'
                );

                return;
            }

            try {

                this.attempt =
                    prepareBookingCreationAttempt(

                        requireBookingSession(this.auth),

                        {

                            customerId: value.customerId,

                            professionalId: value.professionalId,

                            serviceId: value.serviceId,

                            start: value.start,

                            customerMessage:
                                value.customerMessage
                        }
                    );

            } catch {

                this.error.set(
                    'Não foi possível preparar o agendamento.'
                );

                return;
            }
        }

        const attempt = this.attempt;

        try {

            assertBookingSession(
                this.auth,
                attempt.session
            );

        } catch {

            this.error.set(
                'Sessão alterada. Consulte os agendamentos existentes.'
            );

            return;
        }

        this.lookupSubscription?.unsubscribe();

        this.slotsSubscription?.unsubscribe();

        this.submitting.set(true);

        this.unresolved.set(true);

        this.form.disable({ emitEvent: false });

        this.error.set('');

        this.bookingService.create(

            attempt.request,

            attempt.idempotencyKey

        ).pipe(

            take(1),

            takeUntilDestroyed(this.destroyRef),

            finalize(() => this.submitting.set(false))

        ).subscribe({

            next: result => {

                this.completedId.set(result.booking.id);

                this.attempt = null;

                this.unresolved.set(false);

                if (!this.authorized()) {
                    return;
                }

                void this.router.navigate([

                    '/admin',

                    'bookings',

                    result.booking.id
                ]);
            },

            error: () => {

                // Não gerar outra chave automaticamente.
                // Uma falha de transporte pode ocorrer depois
                // de o backend confirmar a transação.

                this.error.set(
                    'Não foi possível confirmar o resultado. ' +
                    'Repita a mesma operação ou consulte a agenda.'
                );
            }
        });
    }
}
