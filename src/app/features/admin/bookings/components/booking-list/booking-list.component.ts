import { formatBusinessRecordNumber, isBusinessRecordNumber } from '../../../../../shared/utils/business-record-number.util';

import {
    BOOKING_CREATION_PERMISSIONS
} from '../../constants/booking-creation-permissions.constants';

import {
    ChangeDetectionStrategy,
    Component,
    OnDestroy,
    computed,
    effect,
    inject,
    signal,
    untracked
} from '@angular/core';

import {
    FormBuilder,
    FormControl
} from '@angular/forms';

import {
    Subscription,
    catchError,
    from,
    map,
    mergeMap,
    of,
    take,
    throwIfEmpty
} from 'rxjs';

import {
    AuthService
} from '../../../../../core/auth/services/auth';

import {
    TENANT_PERMISSIONS,
    TenantPermissionCode
} from '../../../../../core/auth/constants/tenant-permissions.constants';

import {
    TenantActionAuthorizationService
} from '../../../../../core/auth/services/tenant-action-authorization.service';

import {
    AvailabilityContextService
} from '../../../availability/services/availability-context.service';

import {
    formatAvailabilityInstant,
    isValidAvailabilityTimeZone
} from '../../../availability/utils/availability-date.util';

import {
    Booking
} from '../../models/booking.model';

import {
    BOOKING_STATUSES,
    BOOKING_STATUS_LABELS,
    BookingStatus
} from '../../models/booking-status.model';

import {
    BookingQueryRequest
} from '../../requests/booking-query.request';

import {
    BookingService
} from '../../services/booking.service';

import {
    BookingPartyKind,
    BookingPartyLookupService
} from '../../services/booking-party-lookup.service';

import {
    BookingSessionSnapshot,
    assertBookingSession,
    requireBookingSession
} from '../../utils/booking-session.util';

import {
    BOOKING_LIST_PAGE_SIZE,
    bookingListErrorMessage,
    buildBookingListQuery,
    defaultBookingListFilter,
    formatBookingPrice,
    sortBookingList,
    summarizeBookingList
} from '../../utils/booking-list.util';

interface BookingListContext {

    readonly timezone: string;

    readonly tenantTimezone: boolean;
}

interface BookingPartyJob {

    readonly kind: BookingPartyKind;

    readonly id: string;

    readonly key: string;
}

@Component({

    selector: 'app-booking-list',

    standalone: false,

    templateUrl: './booking-list.component.html',

    styleUrl: './booking-list.component.scss',

    changeDetection:
        ChangeDetectionStrategy.OnPush,

    providers: [
        TenantActionAuthorizationService
    ]
})
export class BookingListComponent implements OnDestroy {

    readonly formatRecordNumber = formatBusinessRecordNumber;

    private readonly auth =
        inject(AuthService);

    private readonly authorization =
        inject(TenantActionAuthorizationService);

    private readonly bookingService =
        inject(BookingService);

    private readonly contextService =
        inject(AvailabilityContextService);

    private readonly partyLookup =
        inject(BookingPartyLookupService);

    private readonly formBuilder =
        inject(FormBuilder);

    private readonly initialSession:
        BookingSessionSnapshot | null =
        this.captureSession();

    private readonly context =
        signal<BookingListContext | null>(null);

    private readonly rows =
        signal<readonly Booking[]>([]);

    private readonly names =
        signal<ReadonlyMap<string, string>>(
            new Map<string, string>()
        );

    private contextSubscription?: Subscription;

    private listSubscription?: Subscription;

    private namesSubscription?: Subscription;

    private version: number = 0;

    private destroyed: boolean = false;

    readonly filters =
        this.formBuilder.nonNullable.group({

            fromDate: '',

            toDate: '',

            customerId: '',

            professionalId: '',
            customerRecordNumber: '',
            professionalRecordNumber: '',

            status: new FormControl<BookingStatus | ''>(
                '',
                {
                    nonNullable: true
                }
            )
        });

    readonly statuses = BOOKING_STATUSES;

    readonly statusLabels = BOOKING_STATUS_LABELS;

    readonly loading = signal(false);

    readonly loaded = signal(false);

    readonly error = signal<string | null>(null);

    readonly contextError = signal<string | null>(null);

    readonly page = signal(1);

    readonly sessionValid = computed((): boolean => {

        if (this.initialSession === null) {
            return false;
        }

        try {

            assertBookingSession(
                this.auth,
                this.initialSession
            );

            return true;

        } catch {

            return false;
        }
    });

    readonly canRead = computed((): boolean =>

        this.sessionValid()
        && this.authorization.canRead(
            TENANT_PERMISSIONS.BOOKINGS_READ
        )
    );

    readonly canCreate = computed((): boolean =>
        this.canRead()
        && this.authorization.canExecute(
            BOOKING_CREATION_PERMISSIONS
        )
    );

    readonly canReadCustomers =
        computed((): boolean =>

            this.canReadComplement(
                TENANT_PERMISSIONS.CUSTOMERS_READ
            )
        );

    readonly canReadProfessionals =
        computed((): boolean =>

            this.canReadComplement(
                TENANT_PERMISSIONS.PROFESSIONALS_READ
            )
        );

    readonly canReadTimezone =
        computed((): boolean =>

            this.canReadComplement(
                TENANT_PERMISSIONS.AVAILABILITY_READ
            )
        );

    private readonly accessKey =
        computed((): string => [

            this.canRead(),

            this.canReadCustomers(),

            this.canReadProfessionals(),

            this.canReadTimezone()

        ].join(':'));

    readonly timezone =
        computed((): string | null => {

            const context = this.context();

            if (
                !this.canRead()
                || !context
                || context.tenantTimezone
                    !== this.canReadTimezone()
            ) {

                return null;
            }

            return context.timezone;
        });

    readonly bookings =
        computed((): readonly Booking[] =>

            this.canRead()
            && this.timezone() !== null

                ? this.rows()

                : []
        );

    readonly summary = computed(() =>
        summarizeBookingList(this.bookings())
    );

    readonly pageCount = computed((): number =>

        Math.max(
            1,
            Math.ceil(
                this.bookings().length
                / BOOKING_LIST_PAGE_SIZE
            )
        )
    );

    readonly visibleBookings =
        computed((): readonly Booking[] => {

            const start: number =
                (this.page() - 1)
                * BOOKING_LIST_PAGE_SIZE;

            return this.bookings().slice(
                start,
                start + BOOKING_LIST_PAGE_SIZE
            );
        });

    constructor() {

        effect(() => {

            this.accessKey();

            untracked(() => {

                this.reloadContext();
            });
        });
    }

    reloadContext(): void {

        this.cancelRequests();

        const version = ++this.version;

        const accessKey = this.accessKey();

        this.context.set(null);

        this.clearResults();

        this.contextError.set(null);

        this.filters.reset();

        if (!this.canRead()) {

            return;
        }

        if (!this.canReadTimezone()) {

            this.initializeContext(
                'UTC',
                false
            );

            return;
        }

        this.loading.set(true);

        this.contextSubscription =
            this.contextService.get().pipe(

                take(1),

                throwIfEmpty(
                    () => new Error(
                        'Contexto temporal ausente.'
                    )
                )

            ).subscribe({

                next: context => {

                    if (
                        !this.isCurrent(
                            version,
                            accessKey
                        )
                    ) {

                        return;
                    }

                    if (
                        context.tenantId
                            !== this.initialSession?.tenantId
                        || !isValidAvailabilityTimeZone(
                            context.timezone
                        )
                    ) {

                        this.loading.set(false);

                        this.contextError.set(
                            'Contexto temporal inconsistente.'
                        );

                        return;
                    }

                    this.initializeContext(
                        context.timezone,
                        true
                    );
                },

                error: () => {

                    if (
                        this.isCurrent(
                            version,
                            accessKey
                        )
                    ) {

                        this.loading.set(false);

                        this.contextError.set(
                            'Não foi possível identificar o fuso horário do estabelecimento.'
                        );
                    }
                }
            });
    }

    search(): void {

        const timezone = this.timezone();

        if (!this.canRead() || timezone === null) {

            return;
        }

        this.listSubscription?.unsubscribe();

        this.namesSubscription?.unsubscribe();

        const version = ++this.version;

        const accessKey = this.accessKey();

        this.clearResults();

        let query: BookingQueryRequest;

        try {

            if ((!this.canReadCustomers() && this.filters.controls.customerRecordNumber.value.trim())
                || (!this.canReadProfessionals() && this.filters.controls.professionalRecordNumber.value.trim())) {
                throw new Error('Consulta complementar não autorizada.');
            }

            query = buildBookingListQuery(
                this.filters.getRawValue(),
                timezone
            );

        } catch {

            this.error.set(
                'Verifique as datas, o status e os identificadores. O período máximo é de 31 dias.'
            );

            return;
        }

        this.loading.set(true);

        this.listSubscription =
            this.bookingService.list(query).pipe(

                take(1),

                throwIfEmpty(
                    () => new Error(
                        'Resposta de agendamentos ausente.'
                    )
                )

            ).subscribe({

                next: bookings => {

                    if (
                        !this.isCurrent(
                            version,
                            accessKey
                        )
                    ) {

                        return;
                    }

                    if (
                        bookings.some(
                            booking => booking.tenantId
                                !== this.initialSession?.tenantId
                        )
                    ) {

                        this.loading.set(false);

                        this.error.set(
                            'Resposta de agendamentos inconsistente.'
                        );

                        return;
                    }

                    this.rows.set(
                        sortBookingList(bookings)
                    );

                    this.loading.set(false);

                    this.loaded.set(true);

                    this.loadVisibleNames();
                },

                error: (error: unknown) => {

                    if (
                        this.isCurrent(
                            version,
                            accessKey
                        )
                    ) {

                        this.loading.set(false);

                        this.error.set(
                            bookingListErrorMessage(error)
                        );
                    }
                }
            });
    }

    resetFilters(): void {

        const timezone = this.timezone();

        if (!this.canRead() || timezone === null) {

            return;
        }

        this.filters.reset(
            { ...defaultBookingListFilter(timezone), customerRecordNumber: '', professionalRecordNumber: '' }
        );

        this.search();
    }

    goToPage(value: number): void {

        if (
            !this.canRead()
            || !this.loaded()
            || !Number.isSafeInteger(value)
            || value < 1
            || value > this.pageCount()
            || value === this.page()
        ) {

            return;
        }

        this.page.set(value);

        this.loadVisibleNames();
    }

    filterBy(kind: BookingPartyKind, id: string): void {
        if (!this.canRead()) return;
        const permitted = kind === 'customer' ? this.canReadCustomers() : this.canReadProfessionals();
        if (!permitted) return;
        const row = this.rows().find(booking => kind === 'customer'
            ? booking.customerId === id : booking.professionalId === id);
        const number = kind === 'customer' ? row?.customerRecordNumber : row?.professionalRecordNumber;
        if (!isBusinessRecordNumber(number)) return;

        if (kind === 'customer') {
            this.filters.controls.customerId.setValue('');
            this.filters.controls.customerRecordNumber.setValue(number.padStart(6, '0'));
        } else {
            this.filters.controls.professionalId.setValue('');
            this.filters.controls.professionalRecordNumber.setValue(number.padStart(6, '0'));
        }
        this.search();
    }

    partyLabel(kind: BookingPartyKind, id: string): string {
        if (!this.canRead()) return '';
        const permitted = kind === 'customer' ? this.canReadCustomers() : this.canReadProfessionals();
        if (!permitted) return 'Consulta restrita';
        const row = this.rows().find(booking => kind === 'customer'
            ? booking.customerId === id : booking.professionalId === id);
        const number = kind === 'customer' ? row?.customerRecordNumber : row?.professionalRecordNumber;
        return this.names().get(`${kind}:${id}`) ??
            (isBusinessRecordNumber(number) ? formatBusinessRecordNumber(number) : 'Identificação indisponível');
    }

    formatDate(value: string): string {

        const timezone = this.timezone();

        return timezone === null

            ? ''

            : formatAvailabilityInstant(
                value,
                timezone
            );
    }

    formatPrice(value: number): string {

        return formatBookingPrice(value);
    }

    ngOnDestroy(): void {

        this.destroyed = true;

        ++this.version;

        this.cancelRequests();

        this.clearResults();

        this.context.set(null);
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

    private initializeContext(
        timezone: string,
        tenantTimezone: boolean
    ): void {

        this.context.set({

            timezone,

            tenantTimezone
        });

        this.filters.reset(
            { ...defaultBookingListFilter(timezone), customerRecordNumber: '', professionalRecordNumber: '' }
        );

        this.search();
    }

    private isCurrent(
        version: number,
        accessKey: string
    ): boolean {

        return !this.destroyed

            && version === this.version

            && this.canRead()

            && accessKey === this.accessKey();
    }

    private clearResults(): void {

        this.rows.set([]);

        this.names.set(
            new Map<string, string>()
        );

        this.page.set(1);

        this.error.set(null);

        this.loading.set(false);

        this.loaded.set(false);
    }

    private cancelRequests(): void {

        this.contextSubscription?.unsubscribe();

        this.listSubscription?.unsubscribe();

        this.namesSubscription?.unsubscribe();
    }

    private loadVisibleNames(): void {

        this.namesSubscription?.unsubscribe();

        this.names.set(
            new Map<string, string>()
        );

        if (!this.canRead()) {

            return;
        }

        const jobs =
            new Map<string, BookingPartyJob>();

        for (const booking of this.visibleBookings()) {

            if (this.canReadCustomers()) {

                const key =
                    `customer:${booking.customerId}`;

                jobs.set(key, {

                    kind: 'customer',

                    id: booking.customerId,

                    key
                });
            }

            if (this.canReadProfessionals()) {

                const key =
                    `professional:${booking.professionalId}`;

                jobs.set(key, {

                    kind: 'professional',

                    id: booking.professionalId,

                    key
                });
            }
        }

        if (jobs.size === 0) {

            return;
        }

        const version = this.version;

        const accessKey = this.accessKey();

        const page = this.page();

        this.namesSubscription =
            from(Array.from(jobs.values())).pipe(

                mergeMap(
                    job => this.partyLookup.getName(
                        job.kind,
                        job.id
                    ).pipe(

                        take(1),

                        map(name => ({
                            key: job.key,
                            name
                        })),

                        catchError(() => of({

                            key: job.key,

                            name: null
                        }))
                    ),

                    4
                )

            ).subscribe(result => {

                if (
                    !this.isCurrent(version, accessKey)
                    || this.page() !== page
                    || result.name === null
                ) {

                    return;
                }

                const name: string = result.name;

                this.names.update(current => {

                    const next =
                        new Map(current);

                    next.set(
                        result.key,
                        name
                    );

                    return next;
                });
            });
    }
}
