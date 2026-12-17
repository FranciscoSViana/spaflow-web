import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS } from '../../../../../core/auth/constants/tenant-permissions.constants';

import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject
} from '@angular/core';

interface AvailabilityNavigationItem {

    readonly id: string;

    readonly title: string;

    readonly description: string;

    readonly route: string;

    readonly action: string;

    readonly icon: 'clock' | 'block' | 'calendar';
}

@Component({
    selector: 'app-availability-overview',
    standalone: false,
    providers: [TenantActionAuthorizationService],
    templateUrl: './availability-overview.component.html',
    styleUrl: './availability-overview.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class AvailabilityOverviewComponent {

    private readonly authorization = inject(TenantActionAuthorizationService);
    
    readonly canAccess = computed(() =>
        this.authorization.canExecute([
            TENANT_PERMISSIONS.AVAILABILITY_READ,
            TENANT_PERMISSIONS.PROFESSIONALS_READ
        ])
    );

    readonly canManage = computed(() =>
        this.canAccess() && this.authorization.canExecute([
            TENANT_PERMISSIONS.AVAILABILITY_READ,
            TENANT_PERMISSIONS.PROFESSIONALS_READ,
            TENANT_PERMISSIONS.AVAILABILITY_MANAGE
        ])
    );


    readonly navigationItems:
        readonly AvailabilityNavigationItem[] =
        Object.freeze([

            Object.freeze({

                id: 'weekly-hours',

                title: 'Horários semanais',

                description:
                    'Configure os períodos recorrentes de atendimento do estabelecimento e dos profissionais.',

                route: '/admin/availability/weekly-hours',

                action: 'Gerenciar horários',

                icon: 'clock' as const

            }),

            Object.freeze({

                id: 'time-blocks',

                title: 'Bloqueios de agenda',

                description:
                    'Gerencie feriados, ausências, manutenções e indisponibilidades temporárias.',

                route: '/admin/availability/blocks',

                action: 'Gerenciar bloqueios',

                icon: 'block' as const

            }),

            Object.freeze({

                id: 'available-slots',

                title: 'Consultar disponibilidade',

                description:
                    'Consulte os horários disponíveis considerando duração, intervalos e ocupação da agenda.',

                route: '/admin/availability/slots',

                action: 'Consultar horários',

                icon: 'calendar' as const

            })

        ]);
}
