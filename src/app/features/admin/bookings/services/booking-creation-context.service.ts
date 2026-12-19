import {
    Injectable,
    inject
} from '@angular/core';

import {
    Observable,
    defer,
    forkJoin,
    map,
    switchMap
} from 'rxjs';

import {
    AuthService
} from '../../../../core/auth/services/auth';

import {
    TenantActionAuthorizationService
} from '../../../../core/auth/services/tenant-action-authorization.service';

import {
    SpaServiceService
} from '../../catalog/services/spa-service.service';

import {
    ProfessionalService
} from '../../professionals/services/professional.service';

import {
    AvailabilityContextService
} from '../../availability/services/availability-context.service';

import {
    AvailableSlotsService
} from '../../availability/services/available-slots.service';

import {
    AvailableSlot
} from '../../availability/models/available-slot.model';

import {
    BookingServiceConfiguration
} from '../models/booking-service-configuration.model';

import {
    BOOKING_CREATION_PERMISSIONS
} from '../constants/booking-creation-permissions.constants';

import {
    resolveBookingServiceConfiguration
} from '../utils/booking-creation.util';

import {
    requireBookingSession,
    assertBookingSession
} from '../utils/booking-session.util';

@Injectable()
export class BookingCreationContextService {

    private readonly auth = inject(AuthService);

    private readonly authorization =
        inject(TenantActionAuthorizationService);

    private readonly catalog =
        inject(SpaServiceService);

    private readonly professionals =
        inject(ProfessionalService);

    private readonly availability =
        inject(AvailabilityContextService);

    private readonly slots =
        inject(AvailableSlotsService);

    private authorized<T>(
        operation: () => Observable<T>
    ): Observable<T> {

        return defer(() => {

            const session =
                requireBookingSession(this.auth);

            this.requireAccess();

            return operation().pipe(

                map(result => {

                    assertBookingSession(
                        this.auth,
                        session
                    );

                    this.requireAccess();

                    return result;
                })
            );
        });
    }

    private requireAccess(): void {

        if (
            !this.authorization.canExecute(
                BOOKING_CREATION_PERMISSIONS
            )
        ) {
            throw new Error(
                'Criação de agendamentos não autorizada.'
            );
        }
    }

    timezone(): Observable<string> {

        return this.authorized(() =>
            this.availability.get().pipe(
                map(context => context.timezone)
            )
        );
    }

    services(page: number = 0) {

        return this.authorized(() =>
            this.catalog.list({

                page,

                size: 20,

                status: 'ACTIVE'
            })
        );
    }

    professionalPage(page: number = 0) {

        return this.authorized(() =>
            this.professionals.list({

                page,

                size: 20
            })
        );
    }

    configuration(
        serviceId: string,
        professionalId: string
    ): Observable<BookingServiceConfiguration> {

        return this.authorized(() =>

            forkJoin({

                service:
                    this.catalog.get(serviceId),

                professional:
                    this.professionals.get(professionalId),

                associations:
                    this.professionals.listServices(
                        professionalId
                    )

            }).pipe(

                map(result => {

                    const association =
                        result.associations.find(
                            item =>
                                item.serviceId.toLowerCase()
                                === serviceId.toLowerCase()
                        );

                    if (!association) {
                        throw new Error(
                            'Profissional não vinculado ao serviço.'
                        );
                    }

                    return resolveBookingServiceConfiguration(
                        result.service,
                        result.professional,
                        association
                    );
                })
            )
        );
    }

    availableSlots(
        serviceId: string,
        professionalId: string,
        date: string
    ): Observable<{
        readonly configuration: BookingServiceConfiguration;
        readonly slots: readonly AvailableSlot[];
    }> {

        return this.authorized(() =>

            this.configuration(
                serviceId,
                professionalId
            ).pipe(

                switchMap(configuration =>

                    this.slots.list({

                        professionalId:
                            configuration.professionalId,

                        date,

                        durationMinutes:
                            configuration.durationMinutes,

                        bufferBeforeMinutes:
                            configuration.bufferBeforeMinutes,

                        bufferAfterMinutes:
                            configuration.bufferAfterMinutes,

                        stepMinutes: 15

                    }).pipe(

                        map(slots => Object.freeze({

                            configuration,

                            slots
                        }))
                    )
                )
            )
        );
    }
}
