import {
    TENANT_PERMISSIONS,
    TenantPermissionCode
} from '../../../../core/auth/constants/tenant-permissions.constants';

export const BOOKING_CREATION_PERMISSIONS:
    readonly TenantPermissionCode[] = Object.freeze([

        TENANT_PERMISSIONS.BOOKINGS_READ,

        TENANT_PERMISSIONS.BOOKINGS_CREATE,

        TENANT_PERMISSIONS.CUSTOMERS_READ,

        TENANT_PERMISSIONS.SERVICES_READ,

        TENANT_PERMISSIONS.PROFESSIONALS_READ,

        TENANT_PERMISSIONS.AVAILABILITY_READ
    ]);
