import {
    AdminNavigationGroup,
    AdminNavigationItem
} from '../models/admin-navigation-item.model';

import {
    TenantPermissionCode,
    TENANT_PERMISSIONS
} from './tenant-permissions.constants';

function navigationItem(
    id: string,
    label: string,
    path: string,
    ...permissions: TenantPermissionCode[]
): AdminNavigationItem {

    return Object.freeze({

        id,

        label,

        path,

        requirement: Object.freeze({

            mode: 'ALL' as const,

            permissions: Object.freeze([
                ...permissions
            ])
        })
    });
}

function navigationGroup(
    id: string,
    label: string,
    items: readonly AdminNavigationItem[]
): AdminNavigationGroup {

    return Object.freeze({

        id,

        label,

        items: Object.freeze([...items])
    });
}

export const ADMIN_NAVIGATION_GROUPS:
    readonly AdminNavigationGroup[] = Object.freeze([

        navigationGroup(
            'overview',
            'Visão geral',
            [
                navigationItem(
                    'dashboard',
                    'Dashboard operacional',
                    '/admin/dashboard',
                    TENANT_PERMISSIONS.DASHBOARD_OPERATIONAL_READ
                ),
                navigationItem('reports-operational', 'Indicadores de agenda', '/admin/reports/operational', TENANT_PERMISSIONS.DASHBOARD_OPERATIONAL_READ),
                navigationItem('reports-financial', 'Dashboard financeiro', '/admin/reports/financial', TENANT_PERMISSIONS.DASHBOARD_FINANCIAL_READ),
                navigationItem('reports-performance', 'Dashboard de desempenho', '/admin/reports/performance', TENANT_PERMISSIONS.DASHBOARD_PERFORMANCE_READ)
            ]
        ),

        navigationGroup(
            'catalog',
            'Catálogo',
            [
                navigationItem(
                    'categories',
                    'Categorias',
                    '/admin/catalog/categories',
                    TENANT_PERMISSIONS.SERVICES_READ
                ),

                navigationItem(
                    'services',
                    'Serviços',
                    '/admin/catalog/services',
                    TENANT_PERMISSIONS.SERVICES_READ
                )
            ]
        ),

        navigationGroup(
            'customers',
            'Relacionamento',
            [
                navigationItem(
                    'customers',
                    'Clientes',
                    '/admin/customers',
                    TENANT_PERMISSIONS.CUSTOMERS_READ
                )
            ]
        ),

        navigationGroup(
            'team',
            'Equipe',
            [
                navigationItem(
                    'professionals',
                    'Profissionais',
                    '/admin/professionals',
                    TENANT_PERMISSIONS.PROFESSIONALS_READ
                )
            ]
        ),

        navigationGroup(
            'availability',
            'Agenda e disponibilidade',
            [
                navigationItem(
                    'availability-overview',
                    'Disponibilidade',
                    '/admin/availability',
                    TENANT_PERMISSIONS.AVAILABILITY_READ
                ),

                navigationItem(
                    'weekly-hours',
                    'Horários semanais',
                    '/admin/availability/weekly-hours',
                    TENANT_PERMISSIONS.AVAILABILITY_READ,
                    TENANT_PERMISSIONS.PROFESSIONALS_READ
                ),

                navigationItem(
                    'time-blocks',
                    'Bloqueios de agenda',
                    '/admin/availability/blocks',
                    TENANT_PERMISSIONS.AVAILABILITY_READ,
                    TENANT_PERMISSIONS.PROFESSIONALS_READ
                ),

                navigationItem(
                    'available-slots',
                    'Horários disponíveis',
                    '/admin/availability/slots',
                    TENANT_PERMISSIONS.AVAILABILITY_READ,
                    TENANT_PERMISSIONS.PROFESSIONALS_READ
                ),

                navigationItem(
                    'bookings',
                    'Agendamentos',
                    '/admin/bookings',
                    TENANT_PERMISSIONS.BOOKINGS_READ
                )
            ]
        ),

        navigationGroup(
            'financial',
            'Financeiro',
            [navigationItem('financial', 'Gestão financeira', '/admin/financial', TENANT_PERMISSIONS.FINANCE_READ)]
        ),
        navigationGroup(
            'communication',
            'Comunicação',
            [
                navigationItem('notification-outbox', 'Notificações', '/admin/notifications', TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ),
                navigationItem('notification-preferences', 'Preferências', '/admin/notifications/preferences', TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_READ),
                navigationItem('notification-templates', 'Modelos de mensagem', '/admin/notifications/templates', TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_READ)
            ]
        ),

        navigationGroup(
            'website',
            'Presença digital',
            [
                navigationItem(
                    'website-editor',
                    'Personalizar site',
                    '/admin/website',
                    'tenant.settings.read'
                )
            ]
        )
    ]);
