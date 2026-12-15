export const AVAILABILITY_POLICY = Object.freeze({

    MIN_DURATION_MINUTES: 5,

    MAX_DURATION_MINUTES: 480,

    MIN_BUFFER_MINUTES: 0,

    MAX_BUFFER_MINUTES: 240,

    MIN_SLOT_STEP_MINUTES: 5,

    MAX_SLOT_STEP_MINUTES: 120,

    DEFAULT_SLOT_STEP_MINUTES: 15,

    MIN_OCCUPIED_MINUTES: 5,

    MAX_OCCUPIED_MINUTES: 960,

    MAX_BLOCK_REASON_LENGTH: 255

} as const);

export const AVAILABILITY_PERMISSIONS = Object.freeze({

    READ: 'tenant.availability.read',

    MANAGE: 'tenant.availability.manage'

} as const);

export type AvailabilityPermission =
    typeof AVAILABILITY_PERMISSIONS[
    keyof typeof AVAILABILITY_PERMISSIONS
    ];
    