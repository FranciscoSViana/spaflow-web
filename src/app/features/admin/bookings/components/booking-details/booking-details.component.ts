import { BookingRescheduleHistory } from '../../models/booking-reschedule-history.model';
import { BOOKING_ACTOR_TYPE_LABELS } from '../../models/booking-status-history.model';
import { recordIdentityLabel } from '../../../../../shared/utils/record-identity.util';
import { formatBusinessRecordNumber } from '../../../../../shared/utils/business-record-number.util';

import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import {
    AvailableSlot
} from '../../../availability/models/available-slot.model';

import {
    AvailableSlotsService
} from '../../../availability/services/available-slots.service';

import {
    currentAvailabilityLocalDate,
    isAvailabilityLocalDate
} from '../../../availability/utils/availability-date.util';

import {
    BookingLifecycleAction,
    BOOKING_LIFECYCLE_LABELS,
    availableBookingLifecycleActions,
    isBookingLifecycleActionAllowed,
    supportsBookingPolicyOverride
} from '../../utils/booking-lifecycle.util';

import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    signal,
    untracked
} from '@angular/core';

import {
    ActivatedRoute
} from '@angular/router';

import {
    toSignal
} from '@angular/core/rxjs-interop';

import {
    Observable,
    Subscription,
    defer,
    map,
    take,
    throwIfEmpty
} from 'rxjs';

import {
    AuthService
} from '../../../../../core/auth/services/auth';

import {
    TenantActionAuthorizationService
} from '../../../../../core/auth/services/tenant-action-authorization.service';

import {
    TENANT_PERMISSIONS,
    TenantPermissionCode
} from '../../../../../core/auth/constants/tenant-permissions.constants';

import {
    AvailabilityContextService
} from '../../../availability/services/availability-context.service';

import {
    formatAvailabilityInstant,
    isValidAvailabilityTimeZone
} from '../../../availability/utils/availability-date.util';

import {
    isCatalogUuid
} from '../../../catalog/validators/catalog-response.validator';

import {
    Booking
} from '../../models/booking.model';

import {
    BOOKING_STATUS_LABELS
} from '../../models/booking-status.model';

import {
    BookingStatusHistory
} from '../../models/booking-status-history.model';

import {
    BookingService
} from '../../services/booking.service';

import {
    BookingPartyLookupService
} from '../../services/booking-party-lookup.service';

import {
    BookingSessionSnapshot,
    assertBookingSession,
    requireBookingSession
} from '../../utils/booking-session.util';

import {
    formatBookingPrice
} from '../../utils/booking-list.util';

import {
    bookingDetailsErrorMessage
} from '../../utils/booking-history.util';

interface BookingManagementDraft {

    readonly booking: Booking;

    readonly action: BookingLifecycleAction;

    readonly date: string;

    readonly slots: readonly AvailableSlot[];

    readonly selectedStart: string;

    readonly reason: string;

    readonly overrideRequested: boolean;

    readonly overrideReason: string;

    readonly loadingSlots: boolean;

    readonly slotsLoaded: boolean;

    readonly error: string | null;
}

interface BookingManagementFeedback {

    readonly bookingId: string;

    readonly success: boolean;

    readonly message: string;
}

interface BookingDetailsRequest {

    readonly id: string | null;

    readonly tenantId: string | null;

    readonly canRead: boolean;

    readonly canReadTimezone: boolean;

    readonly canReadCustomer: boolean;

    readonly canReadProfessional: boolean;

    readonly revision: number;
}

interface BookingDetailsState {

    readonly request: BookingDetailsRequest;

    readonly loading: boolean;

    readonly error: string | null;

    readonly booking: Booking | null;

    readonly timezone: string;

    readonly timezoneNotice: string | null;

    readonly customerName: string | null;

    readonly professionalName: string | null;

    readonly history: readonly BookingStatusHistory[];

    readonly historyLoading: boolean;

    readonly historyError: string | null;
    readonly reschedules: readonly BookingRescheduleHistory[];
    readonly reschedulesLoading: boolean;
    readonly reschedulesError: string | null;
}

@Component({

    selector: 'app-booking-details',

    standalone: false,

    templateUrl: './booking-details.component.html',

    styleUrl: './booking-details.component.scss',

    changeDetection: ChangeDetectionStrategy.OnPush,

    providers: [
        TenantActionAuthorizationService
    ]
})
export class BookingDetailsComponent {
    rescheduleActorLabel(event: BookingRescheduleHistory): string {
        return recordIdentityLabel(event.actorIdentity, BOOKING_ACTOR_TYPE_LABELS[event.actorType]);
    }

    rescheduleDate(value: string, timezone: string): string {
        return new Intl.DateTimeFormat('pt-BR', {
            timeZone: timezone, dateStyle: 'short', timeStyle: 'medium'
        }).format(new Date(value));
    }

    readonly formatRecordNumber = formatBusinessRecordNumber;


    private readonly auth =
        inject(AuthService);

    private readonly authorization =
        inject(TenantActionAuthorizationService);

    private readonly route =
        inject(ActivatedRoute);

    private readonly bookings =
        inject(BookingService);

    private readonly context =
        inject(AvailabilityContextService);

    private readonly parties =
        inject(BookingPartyLookupService);

    private readonly session:
        BookingSessionSnapshot | null =
        this.captureSession();

    private readonly routeId = toSignal(

        this.route.paramMap.pipe(
            map(params => params.get('id'))
        ),

        {
            initialValue: null
        }
    );

    private readonly revision = signal(0);

    private readonly state =
        signal<BookingDetailsState | null>(null);

    readonly statusLabels = BOOKING_STATUS_LABELS;

    readonly canRead = computed((): boolean => {

        if (this.session === null) {

            return false;
        }

        try {

            assertBookingSession(
                this.auth,
                this.session
            );

            return this.authorization.canRead(
                TENANT_PERMISSIONS.BOOKINGS_READ
            );

        } catch {

            return false;
        }
    });

    private readonly request =
        computed((): BookingDetailsRequest => {

            const id = this.routeId();

            return {

                id: isCatalogUuid(id)
                    ? id.toLowerCase()
                    : null,

                tenantId:
                    this.session?.tenantId ?? null,

                canRead:
                    this.canRead(),

                canReadTimezone:
                    this.canReadComplement(
                        TENANT_PERMISSIONS.AVAILABILITY_READ
                    ),

                canReadCustomer:
                    this.canReadComplement(
                        TENANT_PERMISSIONS.CUSTOMERS_READ
                    ),

                canReadProfessional:
                    this.canReadComplement(
                        TENANT_PERMISSIONS.PROFESSIONALS_READ
                    ),

                revision:
                    this.revision()
            };
        });

    readonly view =
        computed((): BookingDetailsState | null => {

            const state = this.state();

            const request = this.request();

            if (
                !request.canRead
                || state === null
                || state.request !== request
            ) {

                return null;
            }

            return state;
        });

    private readonly managementDestroyRef =
        inject(DestroyRef);

    private readonly managementSlotsService =
        inject(AvailableSlotsService);

    private managementSlotsSubscription?: Subscription;

    private managementSlotsVersion = 0;

    private readonly managementDraft =
        signal<BookingManagementDraft | null>(null);

    private readonly managementFeedback =
        signal<BookingManagementFeedback | null>(null);

    readonly managementBusy = signal(false);

    readonly managementLabels =
        BOOKING_LIFECYCLE_LABELS;

    readonly canManage = computed(() =>
        this.canRead()
        && this.authorization.canExecute([
            TENANT_PERMISSIONS.BOOKINGS_READ,
            TENANT_PERMISSIONS.BOOKINGS_MANAGE
        ])
    );

    readonly canOverrideBookingPolicy = computed(() =>
        this.canManage()
        && this.authorization.canExecute([
            TENANT_PERMISSIONS.BOOKINGS_READ,
            TENANT_PERMISSIONS.BOOKINGS_MANAGE,
            TENANT_PERMISSIONS.BOOKINGS_POLICY_OVERRIDE
        ])
    );

    readonly canRescheduleBooking = computed(() =>
        this.canManage()
        && this.canReadComplement(
            TENANT_PERMISSIONS.AVAILABILITY_READ
        )
        && this.view()?.timezoneNotice === null
    );

    readonly activeManagementDraft = computed(() => {

        const draft = this.managementDraft();

        if (
            !draft
            || !this.canManage()
            || this.view()?.booking !== draft.booking
            || (
                draft.action === 'reschedule'
                && !this.canRescheduleBooking()
            )
            || (
                draft.overrideRequested
                && !this.canOverrideBookingPolicy()
            )
        ) {
            return null;
        }

        return draft;
    });

    readonly visibleManagementFeedback = computed(() => {

        const feedback = this.managementFeedback();

        return this.canRead()
            && feedback?.bookingId === this.routeId()
                ? feedback
                : null;
    });

    constructor() {

        effect(() => {

            if (
                this.managementDraft() !== null
                && this.activeManagementDraft() === null
            ) {

                untracked(() =>
                    this.resetManagementDraft()
                );
            }
        });

        this.managementDestroyRef.onDestroy(() => {
            this.managementSlotsSubscription?.unsubscribe();
        });

        effect(onCleanup => {

            const request = this.request();

            const subscription = new Subscription();

            onCleanup(() => {

                subscription.unsubscribe();
            });

            untracked(() => {

                this.load(
                    request,
                    subscription
                );
            });
        });
    }

    managementActions(): readonly BookingLifecycleAction[] {

        const booking = this.view()?.booking;

        if (!booking || !this.canManage()) {
            return [];
        }

        return availableBookingLifecycleActions(
            booking
        ).filter(action =>
            action !== 'reschedule'
            || this.canRescheduleBooking()
        );
    }

    beginManagement(
        action: BookingLifecycleAction
    ): void {

        const booking = this.view()?.booking;

        if (
            !booking
            || this.managementBusy()
            || !this.managementActions().includes(action)
        ) {
            return;
        }

        this.resetManagementDraft();

        this.managementFeedback.set(null);

        this.managementDraft.set({

            booking,

            action,

            date: '',

            slots: [],

            selectedStart: '',

            reason: '',

            overrideRequested: false,

            overrideReason: '',

            loadingSlots: false,

            slotsLoaded: false,

            error: null
        });
    }

    closeManagement(): void {

        if (!this.managementBusy()) {
            this.resetManagementDraft();
        }
    }

    managementSupportsOverride(
        action: BookingLifecycleAction
    ): boolean {

        return supportsBookingPolicyOverride(action);
    }

    changeManagementDate(date: string): void {

        const draft = this.activeManagementDraft();

        if (
            !draft
            || draft.action !== 'reschedule'
            || this.managementBusy()
        ) {
            return;
        }

        this.managementSlotsVersion++;

        this.managementSlotsSubscription?.unsubscribe();

        this.managementDraft.set({

            ...draft,

            date,

            slots: [],

            selectedStart: '',

            loadingSlots: false,

            slotsLoaded: false,

            error: null
        });
    }

    changeManagementReason(reason: string): void {

        const draft = this.activeManagementDraft();

        if (
            draft?.action === 'reschedule'
            && !this.managementBusy()
        ) {

            this.managementDraft.set({
                ...draft,
                reason
            });
        }
    }

    setManagementOverride(requested: boolean): void {

        const draft = this.activeManagementDraft();

        if (
            !draft
            || this.managementBusy()
            || !supportsBookingPolicyOverride(draft.action)
            || (
                requested
                && !this.canOverrideBookingPolicy()
            )
        ) {
            return;
        }

        this.managementDraft.set({

            ...draft,

            overrideRequested: requested,

            overrideReason:
                requested ? draft.overrideReason : '',

            error: null
        });
    }

    changeManagementOverrideReason(reason: string): void {

        const draft = this.activeManagementDraft();

        if (
            draft?.overrideRequested
            && this.canOverrideBookingPolicy()
            && !this.managementBusy()
        ) {

            this.managementDraft.set({
                ...draft,
                overrideReason: reason
            });
        }
    }

    loadManagementSlots(): void {

        const draft = this.activeManagementDraft();

        const timezone = this.view()?.timezone;

        if (
            !draft
            || draft.action !== 'reschedule'
            || this.managementBusy()
            || !timezone
            || !this.canRescheduleBooking()
        ) {
            return;
        }

        if (
            !isAvailabilityLocalDate(draft.date)
            || draft.date < currentAvailabilityLocalDate(
                timezone
            )
        ) {

            this.managementDraft.set({
                ...draft,
                error: 'Informe uma data válida, a partir de hoje.'
            });

            return;
        }

        this.managementSlotsSubscription?.unsubscribe();

        const version = ++this.managementSlotsVersion;

        const originalBooking = draft.booking;

        this.managementDraft.set({

            ...draft,

            slots: [],

            selectedStart: '',

            error: null,

            slotsLoaded: false,

            loadingSlots: true
        });

        const current = (): BookingManagementDraft | null => {

            const state = this.activeManagementDraft();

            return state
                && version === this.managementSlotsVersion
                && state.booking === originalBooking
                && state.date === draft.date
                    ? state
                    : null;
        };

        this.managementSlotsSubscription = defer(() =>

            this.managementSlotsService.list({

                professionalId:
                    originalBooking.professionalId,

                date: draft.date,

                durationMinutes:
                    originalBooking.durationMinutesSnapshot,

                bufferBeforeMinutes:
                    originalBooking.bufferBeforeMinutesSnapshot,

                bufferAfterMinutes:
                    originalBooking.bufferAfterMinutesSnapshot
            })

        ).pipe(

            take(1),

            throwIfEmpty(
                () => new Error('Resposta de horários ausente.')
            ),

            takeUntilDestroyed(
                this.managementDestroyRef
            )

        ).subscribe({

            next: slots => {

                const state = current();

                if (!state) {
                    return;
                }

                const now = Date.now();

                const previousStart =
                    Date.parse(originalBooking.start);

                const duration =
                    originalBooking.durationMinutesSnapshot * 60_000;

                const validSlots = slots.filter(slot => {

                    const start = Date.parse(slot.start);

                    const end = Date.parse(slot.end);

                    return Number.isFinite(start)
                        && Number.isFinite(end)
                        && start > now
                        && start !== previousStart
                        && end - start === duration
                        && currentAvailabilityLocalDate(
                            timezone,
                            start
                        ) === state.date;
                });

                this.managementDraft.set({

                    ...state,

                    slots: validSlots,

                    loadingSlots: false,

                    slotsLoaded: true
                });
            },

            error: () => {

                const state = current();

                if (state) {

                    this.managementDraft.set({

                        ...state,

                        slots: [],

                        loadingSlots: false,

                        slotsLoaded: false,

                        error: 'Não foi possível consultar os horários disponíveis.'
                    });
                }
            }
        });
    }

    selectManagementSlot(start: string): void {

        const draft = this.activeManagementDraft();

        if (
            !draft
            || draft.action !== 'reschedule'
            || this.managementBusy()
            || draft.loadingSlots
            || !draft.slots.some(slot => slot.start === start)
            || Date.parse(start) <= Date.now()
        ) {
            return;
        }

        this.managementDraft.set({

            ...draft,

            selectedStart: start,

            error: null
        });
    }

    submitManagement(): void {

        const draft = this.activeManagementDraft();

        if (!draft || this.managementBusy()) {
            return;
        }

        const booking = draft.booking;

        const invalid = (message: string): void => {

            this.managementDraft.set({
                ...draft,
                error: message
            });
        };

        if (
            !this.managementActions().includes(draft.action)
            || !isBookingLifecycleActionAllowed(
                booking,
                draft.action
            )
        ) {

            invalid(
                'A operação não está mais disponível. Atualize os detalhes.'
            );

            return;
        }

        const overrideReason =
            draft.overrideReason.trim();

        const reason = draft.reason.trim();

        if (
            draft.overrideRequested
            && (
                !this.canOverrideBookingPolicy()
                || !supportsBookingPolicyOverride(draft.action)
                || overrideReason.length === 0
                || overrideReason.length > 500
            )
        ) {

            invalid(
                'A exceção administrativa exige uma justificativa de até 500 caracteres.'
            );

            return;
        }

        if (draft.action === 'reschedule') {

            if (
                draft.loadingSlots
                || !draft.slotsLoaded
                || !draft.slots.some(
                    slot => slot.start === draft.selectedStart
                )
                || Date.parse(draft.selectedStart) <= Date.now()
                || Date.parse(draft.selectedStart)
                    === Date.parse(booking.start)
            ) {

                invalid('Selecione um novo horário disponível.');

                return;
            }

            if (reason.length > 500) {

                invalid('O motivo deve ter até 500 caracteres.');

                return;
            }
        }

        const override = {

            overrideRequested:
                draft.overrideRequested,

            overrideReason:
                draft.overrideRequested
                    ? overrideReason
                    : null
        };

        this.managementBusy.set(true);

        const perform = (): Observable<Booking> => {

            if (
                !this.canManage()
                || this.view()?.booking !== booking
                || (
                    draft.overrideRequested
                    && !this.canOverrideBookingPolicy()
                )
            ) {

                throw new Error('Sessão de gerenciamento inválida.');
            }

            switch (draft.action) {

                case 'confirm':

                    return this.bookings.confirm(
                        booking.id
                    );

                case 'cancel':

                    return this.bookings.cancel(
                        booking.id,
                        override
                    );

                case 'complete':

                    return this.bookings.complete(
                        booking.id
                    );

                case 'no-show':

                    return this.bookings.markNoShow(
                        booking.id
                    );

                case 'reschedule':

                    if (!this.canRescheduleBooking()) {

                        throw new Error(
                            'Reagendamento indisponível.'
                        );
                    }

                    return this.bookings.reschedule(
                        booking.id,
                        {

                            start: draft.selectedStart,

                            reason: reason || null,

                            ...override
                        }
                    );
            }
        };

        defer(perform).pipe(

            take(1),

            throwIfEmpty(
                () => new Error('Resposta de gerenciamento ausente.')
            ),

            map(updated => {

                if (
                    updated.id !== booking.id
                    || updated.tenantId !== booking.tenantId
                ) {

                    throw new Error(
                        'Resposta de gerenciamento inconsistente.'
                    );
                }

                if (
                    draft.action === 'reschedule'
                    && (
                        Date.parse(updated.start)
                            !== Date.parse(draft.selectedStart)
                        || updated.scheduleRevision
                            <= booking.scheduleRevision
                    )
                ) {

                    throw new Error(
                        'Revisão de reagendamento inconsistente.'
                    );
                }

                return updated;
            }),

            takeUntilDestroyed(
                this.managementDestroyRef
            ),

            finalize(() =>
                this.managementBusy.set(false)
            )

        ).subscribe({

            next: () => {

                this.finishManagement(

                    booking.id,

                    true,

                    'Operação realizada com sucesso.'
                );
            },

            error: (error: unknown) => {

                let message =
                    'Não foi possível confirmar o resultado. Consulte o estado atualizado antes de tentar novamente.';

                if (error instanceof HttpErrorResponse) {

                    switch (error.status) {

                        case 403:

                            message =
                                'Operação não autorizada.';

                            break;

                        case 409:

                            message =
                                'A operação entrou em conflito com o estado ou as regras atuais do agendamento.';

                            break;

                        case 400:
                        case 422:

                            message =
                                'Os dados ou as regras da operação são inválidos.';

                            break;
                    }
                }

                this.finishManagement(
                    booking.id,
                    false,
                    message
                );
            }
        });
    }

    private finishManagement(
        id: string,
        success: boolean,
        message: string
    ): void {

        this.resetManagementDraft();

        if (
            this.canRead()
            && this.routeId() === id
        ) {

            this.managementFeedback.set({

                bookingId: id,

                success,

                message
            });

            this.revision.update(
                revision => revision + 1
            );
        }
    }

    private resetManagementDraft(): void {

        this.managementSlotsVersion++;

        this.managementSlotsSubscription?.unsubscribe();

        this.managementDraft.set(null);
    }

    reload(): void {

        if (
            this.canRead()
            && !this.managementBusy()
        ) {

            this.resetManagementDraft();

            this.revision.update(
                value => value + 1
            );
        }
    }

    formatDate(
        value: string,
        timezone: string
    ): string {

        return formatAvailabilityInstant(
            value,
            timezone
        );
    }

    formatPrice(value: number): string {

        return formatBookingPrice(value);
    }

    private captureSession():
        BookingSessionSnapshot | null {

        try {

            return requireBookingSession(this.auth);

        } catch {

            return null;
        }
    }

    private canReadComplement(
        permission: TenantPermissionCode
    ): boolean {

        return this.canRead()
            && this.authorization.canExecute([

                TENANT_PERMISSIONS.BOOKINGS_READ,

                permission
            ]);
    }

    private load(
        request: BookingDetailsRequest,
        subscription: Subscription
    ): void {

        this.state.set(null);

        if (
            !request.canRead
            || request.tenantId === null
        ) {

            return;
        }

        this.state.set({

            request,

            booking: null,

            loading: request.id !== null,

            error: request.id === null
                ? 'Identificador de agendamento inválido.'
                : null,

            timezone: 'UTC',

            timezoneNotice:
                request.canReadTimezone
                    ? 'Consultando fuso do estabelecimento. Horários temporariamente em UTC.'
                    : 'Horários em UTC: perfil sem acesso ao contexto temporal.',

            customerName: null,

            professionalName: null,

            history: [],

            historyLoading: false,

            historyError: null,
            reschedules: [],
            reschedulesLoading: false,
            reschedulesError: null
        });

        if (request.id === null) {

            return;
        }

        const id = request.id;

        const tenantId = request.tenantId;

        const current = (): boolean =>

            !subscription.closed

            && this.canRead()

            && this.request() === request;

        const update = (
            changes: Partial<BookingDetailsState>
        ): void => {

            if (!current()) {

                return;
            }

            this.state.update(state => {

                if (
                    state === null
                    || state.request !== request
                ) {

                    return null;
                }

                return {

                    ...state,

                    ...changes
                };
            });
        };

        const read = <T>(
            factory: () => Observable<T>,
            next: (value: T) => void,
            error: (error: unknown) => void
        ): void => {

            if (!current()) {

                return;
            }

            subscription.add(

                defer(factory).pipe(

                    take(1),

                    throwIfEmpty(
                        () => new Error(
                            'Resposta ausente.'
                        )
                    )

                ).subscribe({

                    next: value => {

                        if (current()) {

                            next(value);
                        }
                    },

                    error: (failure: unknown) => {

                        if (current()) {

                            error(failure);
                        }
                    }
                })
            );
        };

        read(

            () => this.bookings.get(id).pipe(

                map(booking => {

                    if (
                        booking.id.toLowerCase() !== id
                        || booking.tenantId.toLowerCase()
                            !== tenantId
                    ) {

                        throw new Error(
                            'Contexto do agendamento inconsistente.'
                        );
                    }

                    return booking;
                })
            ),

            booking => {

                update({

                    booking,

                    loading: false,

                    historyLoading: true,
                    reschedulesLoading: true
                });

                read(

                    () => this.bookings.history(id).pipe(

                        map(events => {

                            if (
                                events.some(event =>

                                    event.bookingId.toLowerCase()
                                        !== id

                                    || event.tenantId.toLowerCase()
                                        !== tenantId
                                )
                            ) {

                                throw new Error(
                                    'Histórico inconsistente.'
                                );
                            }

                            return events;
                        })
                    ),

                    events => update({

                        history: events,

                        historyLoading: false,

                        historyError: null
                    }),

                    () => update({

                        history: [],

                        historyLoading: false,

                        historyError:
                            'Não foi possível consultar o histórico de status.'
                    })
                );

                read(
                    () => this.bookings.reschedules(id).pipe(map(events => {
                        if (events.some(event => event.bookingId.toLowerCase() !== id)) {
                            throw new Error('Histórico de reagendamentos inconsistente.');
                        }
                        return events;
                    })),
                    events => update({ reschedules: events, reschedulesLoading: false, reschedulesError: null }),
                    () => update({ reschedules: [], reschedulesLoading: false,
                        reschedulesError: 'Não foi possível consultar os reagendamentos.' })
                );
                if (request.canReadTimezone) {

                    read(

                        () => this.context.get().pipe(

                            map(context => {

                                if (
                                    context.tenantId.toLowerCase()
                                        !== tenantId

                                    || !isValidAvailabilityTimeZone(
                                        context.timezone
                                    )
                                ) {

                                    throw new Error(
                                        'Contexto temporal inconsistente.'
                                    );
                                }

                                return context.timezone;
                            })
                        ),

                        timezone => update({

                            timezone,

                            timezoneNotice: null
                        }),

                        () => update({

                            timezone: 'UTC',

                            timezoneNotice:
                                'Fuso do estabelecimento indisponível. Horários exibidos em UTC.'
                        })
                    );
                }

                if (request.canReadCustomer) {

                    read(

                        () => this.parties.getName(
                            'customer',
                            booking.customerId
                        ),

                        customerName => update({
                            customerName
                        }),

                        () => update({
                            customerName: null
                        })
                    );
                }

                if (request.canReadProfessional) {

                    read(

                        () => this.parties.getName(
                            'professional',
                            booking.professionalId
                        ),

                        professionalName => update({
                            professionalName
                        }),

                        () => update({
                            professionalName: null
                        })
                    );
                }
            },

            error => update({

                booking: null,

                loading: false,

                error: bookingDetailsErrorMessage(error)
            })
        );
    }
}
