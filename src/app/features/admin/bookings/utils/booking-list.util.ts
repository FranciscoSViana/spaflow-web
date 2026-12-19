import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    Booking
} from '../models/booking.model';

import {
    BookingListFilter,
    BookingListSummary
} from '../models/booking-list-filter.model';

import {
    BookingQueryRequest
} from '../requests/booking-query.request';

import {
    normalizeBookingQuery
} from '../validators/booking-request.validator';

import {
    availabilityLocalDateTimeToInstant,
    currentAvailabilityLocalDate,
    isAvailabilityLocalDate,
    isValidAvailabilityTimeZone
} from '../../availability/utils/availability-date.util';

export const BOOKING_LIST_PAGE_SIZE: number = 10;

export const BOOKING_LIST_MAX_DAYS: number = 31;

const DAY_MILLISECONDS: number = 86_400_000;

export function defaultBookingListFilter(
    timezone: string,
    reference: number = Date.now()
): BookingListFilter {

    const today: string =
        currentAvailabilityLocalDate(
            timezone,
            reference
        );

    return {

        fromDate: today,

        toDate: today,

        customerId: '',

        professionalId: '',

        status: ''
    };
}

function nextCalendarDate(
    value: string
): string {

    const date: Date =
        new Date(`${value}T00:00:00.000Z`);

    date.setUTCDate(
        date.getUTCDate() + 1
    );

    return date.toISOString().substring(0, 10);
}

export function buildBookingListQuery(
    filter: BookingListFilter,
    timezone: string
): BookingQueryRequest {

    if (!isValidAvailabilityTimeZone(timezone)) {

        throw new Error(
            'Fuso horário inválido.'
        );
    }

    if (
        !isAvailabilityLocalDate(filter.fromDate)
        || !isAvailabilityLocalDate(filter.toDate)
    ) {

        throw new Error(
            'Informe um período válido.'
        );
    }

    const first: number = Date.parse(
        `${filter.fromDate}T00:00:00.000Z`
    );

    const last: number = Date.parse(
        `${filter.toDate}T00:00:00.000Z`
    );

    if (first > last) {

        throw new Error(
            'A data inicial não pode ser posterior à final.'
        );
    }

    const days: number =
        (last - first) / DAY_MILLISECONDS + 1;

    if (days > BOOKING_LIST_MAX_DAYS) {

        throw new Error(
            `Selecione um período de até ${BOOKING_LIST_MAX_DAYS} dias.`
        );
    }

    return normalizeBookingQuery({

        customerId:
            filter.customerId.trim() || null,

        professionalId:
            filter.professionalId.trim() || null,

        customerRecordNumber: filter.customerRecordNumber?.trim() || null,
        professionalRecordNumber: filter.professionalRecordNumber?.trim() || null,

        status:
            filter.status || null,

        from:
            availabilityLocalDateTimeToInstant(
                `${filter.fromDate}T00:00`,
                timezone
            ),

        to:
            availabilityLocalDateTimeToInstant(
                `${nextCalendarDate(filter.toDate)}T00:00`,
                timezone
            )
    });
}

export function sortBookingList(
    bookings: readonly Booking[]
): readonly Booking[] {

    return [...bookings].sort(
        (first: Booking, second: Booking): number => {

            const difference: number =
                Date.parse(first.start)
                - Date.parse(second.start);

            return difference
                || first.id.localeCompare(second.id);
        }
    );
}

export function summarizeBookingList(
    bookings: readonly Booking[]
): BookingListSummary {

    return {

        total: bookings.length,

        pending: bookings.filter(
            booking =>
                booking.status === 'PENDING_CONFIRMATION'
        ).length,

        confirmed: bookings.filter(
            booking =>
                booking.status === 'CONFIRMED'
        ).length,

        completed: bookings.filter(
            booking =>
                booking.status === 'COMPLETED'
        ).length
    };
}

const currencyFormatter = new Intl.NumberFormat(
    'pt-BR',
    {
        style: 'currency',
        currency: 'BRL'
    }
);

export function formatBookingPrice(
    value: number
): string {

    return currencyFormatter.format(value);
}

export function bookingListErrorMessage(
    error: unknown
): string {

    if (error instanceof HttpErrorResponse) {

        switch (error.status) {

            case 0:

                return 'Não foi possível conectar ao servidor.';

            case 401:

                return 'Sua sessão não está autorizada.';

            case 403:

                return 'Você não possui permissão para esta consulta.';

            case 429:

                return 'Muitas solicitações. Tente novamente em instantes.';
        }
    }

    return 'Não foi possível consultar os agendamentos.';
}
