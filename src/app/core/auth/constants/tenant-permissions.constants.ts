export const TENANT_PERMISSIONS = Object.freeze({

    WEBSITE_SETTINGS_READ:
        'tenant.settings.read',

    WEBSITE_SETTINGS_MANAGE:
        'tenant.settings.manage',


    DASHBOARD_OPERATIONAL_READ:
        'tenant.dashboard.operational.read',

    DASHBOARD_FINANCIAL_READ:
        'tenant.dashboard.financial.read',

    DASHBOARD_PERFORMANCE_READ:
        'tenant.dashboard.performance.read',

    SERVICES_READ:
        'tenant.services.read',

    SERVICES_MANAGE:
        'tenant.services.manage',

    PROFESSIONALS_READ:
        'tenant.professionals.read',

    PROFESSIONALS_MANAGE:
        'tenant.professionals.manage',

    AVAILABILITY_READ:
        'tenant.availability.read',

    AVAILABILITY_MANAGE:
        'tenant.availability.manage',

    CUSTOMERS_READ:
        'tenant.customers.read',

    CUSTOMERS_CREATE:
        'tenant.customers.create',

    CUSTOMERS_UPDATE:
        'tenant.customers.update',

    BOOKINGS_READ:
        'tenant.bookings.read',

    BOOKINGS_CREATE:
        'tenant.bookings.create',

    BOOKINGS_MANAGE:
        'tenant.bookings.manage',

    BOOKINGS_POLICY_OVERRIDE:
        'tenant.bookings.policy.override',

    FINANCE_READ:
        'tenant.finance.read',

    FINANCE_MANAGE: 'tenant.finance.manage',
    FINANCE_DISCOUNT_MANAGE: 'tenant.finance.discount.manage',
    FINANCE_PAYMENT_EXECUTE: 'tenant.finance.payment.execute',
    FINANCE_REFUND_EXECUTE: 'tenant.finance.refund.execute',
    FINANCE_EXPENSE_CREATE: 'tenant.finance.expense.create',
    FINANCE_PAYMENT_APPROVE: 'tenant.finance.payment.approve',
    FINANCE_EXPENSE_REVERSAL_EXECUTE: 'tenant.finance.expense.reversal.execute',

    NOTIFICATION_OUTBOX_READ: 'tenant.notification.outbox.read',
    NOTIFICATION_PREFERENCES_READ: 'tenant.notification.preferences.read',
    NOTIFICATION_PREFERENCES_MANAGE: 'tenant.notification.preferences.manage',
    NOTIFICATION_TEMPLATES_READ: 'tenant.notification.templates.read',
    NOTIFICATION_TEMPLATES_MANAGE: 'tenant.notification.templates.manage'

} as const);

export type TenantPermissionCode =
    typeof TENANT_PERMISSIONS[
        keyof typeof TENANT_PERMISSIONS
    ];

export const TENANT_PERMISSION_CODES:
    readonly TenantPermissionCode[] =
    Object.freeze(
        Object.values(TENANT_PERMISSIONS)
    );

const TENANT_PERMISSION_INDEX:
    ReadonlySet<string> =
    new Set<string>(TENANT_PERMISSION_CODES);

export function isKnownTenantPermission(
    value: unknown
): value is TenantPermissionCode {

    return typeof value === 'string'
        && TENANT_PERMISSION_INDEX.has(value);
}
