import { recordIdentityLabel } from '../../../../../shared/utils/record-identity.util';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input
} from '@angular/core';

import {
    BookingStatusHistory
} from '../../models/booking-status-history.model';

import {
    bookingHistoryActorLabel,
    bookingHistoryTransitionLabel,
    sortBookingStatusHistory
} from '../../utils/booking-history.util';

@Component({

    selector: 'app-booking-status-history',

    standalone: false,

    templateUrl: './booking-status-history.component.html',

    styleUrl: './booking-status-history.component.scss',

    changeDetection: ChangeDetectionStrategy.OnPush
})
export class BookingStatusHistoryComponent {

    readonly events =
        input.required<readonly BookingStatusHistory[]>();

    readonly timezone =
        input.required<string>();

    readonly orderedEvents = computed(() =>
        sortBookingStatusHistory(this.events())
    );

    transitionLabel(
        event: BookingStatusHistory
    ): string {

        return bookingHistoryTransitionLabel(event);
    }

    actorLabel(
        event: BookingStatusHistory
    ): string {

        const role = bookingHistoryActorLabel(event);
        return event.actorIdentity
            ? recordIdentityLabel(event.actorIdentity, role) + ' (' + role + ')'
            : role;
    }

    formatDate(value: string): string {

        return new Intl.DateTimeFormat(
            'pt-BR',
            {
                timeZone: this.timezone(),
                dateStyle: 'short',
                timeStyle: 'medium'
            }
        ).format(new Date(value));
    }
}
