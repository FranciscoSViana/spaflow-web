export type PaymentPolicy = 'NONE' | 'DEPOSIT' | 'FULL';

export interface TenantSettingsRequest {
    readonly publicName: string;
    readonly logoUrl: string | null;
    readonly primaryColor: string | null;
    readonly secondaryColor: string | null;
    readonly whatsappPhone: string | null;
    readonly contactEmail: string | null;
    readonly paymentPolicy: PaymentPolicy;
    readonly pendingTtlMinutes: number;
}

export interface TenantSettingsResponse
    extends TenantSettingsRequest {
    readonly tenantId: string;
}

export interface TenantBookingPolicy {
    readonly minimumBookingNoticeMinutes: number;
    readonly maximumBookingAdvanceDays: number;
    readonly minimumCancellationNoticeHours: number;
    readonly minimumRescheduleNoticeHours: number;
    readonly maximumFutureBookingsPerCustomer: number;
    readonly maximumReschedulesPerBooking: number;
}

export interface TenantDomain {
    readonly id: string;
    readonly tenantId: string;
    readonly hostname: string;
    readonly primary: boolean;
    readonly verifiedAt: string | null;
    readonly createdAt: string;
}

export interface CreateTenantDomainRequest {
    readonly hostname: string;
}

export const BOOKING_POLICY_FIELDS = [
    {
        key: 'minimumBookingNoticeMinutes',
        label: 'Antecedência mínima para agendar (minutos)',
        min: 0,
        max: 10080
    },
    {
        key: 'maximumBookingAdvanceDays',
        label: 'Antecedência máxima para agendar (dias)',
        min: 1,
        max: 365
    },
    {
        key: 'minimumCancellationNoticeHours',
        label: 'Antecedência mínima para cancelar (horas)',
        min: 0,
        max: 8760
    },
    {
        key: 'minimumRescheduleNoticeHours',
        label: 'Antecedência mínima para reagendar (horas)',
        min: 0,
        max: 8760
    },
    {
        key: 'maximumFutureBookingsPerCustomer',
        label: 'Agendamentos futuros por cliente',
        min: 1,
        max: 1000
    },
    {
        key: 'maximumReschedulesPerBooking',
        label: 'Reagendamentos por atendimento',
        min: 0,
        max: 1000
    }
] as const;

export const PAYMENT_POLICIES: readonly PaymentPolicy[] = [
    'NONE',
    'DEPOSIT',
    'FULL'
];

export function isTenantUuid(value: unknown): value is string {
    return typeof value === 'string'
        && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
            .test(value);
}

export function isIntegerInRange(
    value: unknown,
    min: number,
    max: number
): value is number {
    return typeof value === 'number'
        && Number.isSafeInteger(value)
        && value >= min
        && value <= max;
}

export function isBookingPolicy(
    value: unknown
): value is TenantBookingPolicy {

    if (!value || typeof value !== 'object') {
        return false;
    }

    const policy = value as TenantBookingPolicy;

    return BOOKING_POLICY_FIELDS.every(field =>
        isIntegerInRange(
            policy[field.key],
            field.min,
            field.max
        )
    );
}

export function isSettingsRequest(
    value: unknown
): value is TenantSettingsRequest {

    if (!value || typeof value !== 'object') {
        return false;
    }

    const settings = value as TenantSettingsRequest;

    const optionalText = (
        text: unknown,
        max: number
    ): boolean =>
        text === null
        || (typeof text === 'string' && text.length <= max);

    const optionalColor = (color: unknown): boolean =>
        color === null
        || (
            typeof color === 'string'
            && /^#[0-9a-f]{6}$/i.test(color)
        );

    return typeof settings.publicName === 'string'
        && settings.publicName.trim().length > 0
        && settings.publicName.length <= 150
        && optionalText(settings.logoUrl, 2048)
        && optionalColor(settings.primaryColor)
        && optionalColor(settings.secondaryColor)
        && optionalText(settings.whatsappPhone, 20)
        && optionalText(settings.contactEmail, 254)
        && PAYMENT_POLICIES.includes(settings.paymentPolicy)
        && isIntegerInRange(settings.pendingTtlMinutes, 5, 1440);
}

export function normalizeHostname(
    value: unknown
): string | null {

    if (typeof value !== 'string') {
        return null;
    }

    const hostname = value.trim().toLowerCase();

    if (
        hostname.length === 0
        || hostname.length > 253
        || /[\s/:@?#%\\]/.test(hostname)
        || hostname.endsWith('.')
        || !hostname.includes('.')
    ) {
        return null;
    }

    try {
        const normalized = new URL(`https://${hostname}`).hostname;

        if (
            normalized.length > 253
            || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(normalized)
            || /^\d+(?:\.\d+){3}$/.test(normalized)
        ) {
            return null;
        }

        const valid = normalized.split('.').every(label =>
            label.length <= 63
            && !label.startsWith('-')
            && !label.endsWith('-')
        );

        return valid ? normalized : null;

    } catch {
        return null;
    }
}
