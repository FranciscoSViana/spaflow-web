import {
    AbstractControl,
    ValidationErrors,
    ValidatorFn
} from '@angular/forms';

import {
    isCatalogUuid
} from '../../catalog/validators/catalog-response.validator';

import {
    isAvailabilityDay
} from '../models/availability-day.model';

import {
    AVAILABILITY_POLICY
} from '../models/availability-policy.model';

import {
    compareAvailabilityLocalTimes,
    isAvailabilityInstant,
    isAvailabilityLocalDate,
    isAvailabilityLocalTime,
    isAvailabilityOffsetDateTime
} from '../utils/availability-date.util';

export const availabilityProfessionalValidator:
    ValidatorFn = (
        control: AbstractControl
    ): ValidationErrors | null => {

        const value: unknown = control.value;

        if (value === null || value === '') {
            return null;
        }

        return isCatalogUuid(value)
            ? null
            : { invalidProfessional: true };
    };

export const availabilityRequiredProfessionalValidator:
    ValidatorFn = (
        control: AbstractControl
    ): ValidationErrors | null => {

        return isCatalogUuid(control.value)
            ? null
            : { invalidProfessional: true };
    };

export const availabilityDayValidator:
    ValidatorFn = (
        control: AbstractControl
    ): ValidationErrors | null => {

        return isAvailabilityDay(control.value)
            ? null
            : { invalidAvailabilityDay: true };
    };

export const availabilityLocalTimeValidator:
    ValidatorFn = (
        control: AbstractControl
    ): ValidationErrors | null => {

        return isAvailabilityLocalTime(control.value)
            ? null
            : { invalidLocalTime: true };
    };

export const availabilityLocalDateValidator:
    ValidatorFn = (
        control: AbstractControl
    ): ValidationErrors | null => {

        return isAvailabilityLocalDate(control.value)
            ? null
            : { invalidLocalDate: true };
    };

export const availabilityInstantValidator:
    ValidatorFn = (
        control: AbstractControl
    ): ValidationErrors | null => {

        return isAvailabilityInstant(control.value)
            ? null
            : { invalidInstant: true };
    };

export const availabilityBlockReasonValidator:
    ValidatorFn = (
        control: AbstractControl
    ): ValidationErrors | null => {

        const value: unknown = control.value;

        if (value === null || value === '') {
            return null;
        }

        if (typeof value !== 'string') {
            return { invalidBlockReason: true };
        }

        if (
            value.length >
            AVAILABILITY_POLICY.MAX_BLOCK_REASON_LENGTH
        ) {

            return {
                blockReasonMaxLength: {
                    requiredLength:
                        AVAILABILITY_POLICY.MAX_BLOCK_REASON_LENGTH,
                    actualLength: value.length
                }
            };
        }

        return null;
    };

export function availabilityIntegerValidator(
    minimum: number,
    maximum: number
): ValidatorFn {

    if (
        !Number.isSafeInteger(minimum)
        || !Number.isSafeInteger(maximum)
        || minimum > maximum
    ) {
        throw new Error('Limites numéricos inválidos.');
    }

    return (
        control: AbstractControl
    ): ValidationErrors | null => {

        const value: unknown = control.value;

        if (
            typeof value !== 'number'
            || !Number.isSafeInteger(value)
            || value < minimum
            || value > maximum
        ) {

            return {
                availabilityIntegerRange: {
                    minimum,
                    maximum
                }
            };
        }

        return null;
    };
}

export function availabilityWeeklyHoursRangeValidator(
    startField: string = 'start',
    endField: string = 'end'
): ValidatorFn {

    return (
        control: AbstractControl
    ): ValidationErrors | null => {

        const start: unknown =
            control.get(startField)?.value;

        const end: unknown =
            control.get(endField)?.value;

        if (
            !isAvailabilityLocalTime(start)
            || !isAvailabilityLocalTime(end)
        ) {
            return null;
        }

        return compareAvailabilityLocalTimes(start, end) < 0
            ? null
            : { invalidWeeklyHoursRange: true };
    };
}

export function availabilityInstantRangeValidator(
    startField: string = 'start',
    endField: string = 'end'
): ValidatorFn {

    return (
        control: AbstractControl
    ): ValidationErrors | null => {

        const start: unknown =
            control.get(startField)?.value;

        const end: unknown =
            control.get(endField)?.value;

        if (
            !isAvailabilityOffsetDateTime(start)
            || !isAvailabilityOffsetDateTime(end)
        ) {
            return null;
        }

        return Date.parse(start) < Date.parse(end)
            ? null
            : { invalidInstantRange: true };
    };
}

export const availabilityDurationValidator:
    ValidatorFn = availabilityIntegerValidator(
        AVAILABILITY_POLICY.MIN_DURATION_MINUTES,
        AVAILABILITY_POLICY.MAX_DURATION_MINUTES
    );

export const availabilityBufferValidator:
    ValidatorFn = availabilityIntegerValidator(
        AVAILABILITY_POLICY.MIN_BUFFER_MINUTES,
        AVAILABILITY_POLICY.MAX_BUFFER_MINUTES
    );

export const availabilitySlotStepValidator:
    ValidatorFn = availabilityIntegerValidator(
        AVAILABILITY_POLICY.MIN_SLOT_STEP_MINUTES,
        AVAILABILITY_POLICY.MAX_SLOT_STEP_MINUTES
    );

export function availabilityOccupiedDurationValidator(
    durationField: string = 'durationMinutes',
    beforeField: string = 'bufferBeforeMinutes',
    afterField: string = 'bufferAfterMinutes'
): ValidatorFn {

    return (
        control: AbstractControl
    ): ValidationErrors | null => {

        const duration: unknown =
            control.get(durationField)?.value;

        const before: unknown =
            control.get(beforeField)?.value;

        const after: unknown =
            control.get(afterField)?.value;

        if (
            typeof duration !== 'number'
            || typeof before !== 'number'
            || typeof after !== 'number'
            || !Number.isSafeInteger(duration)
            || !Number.isSafeInteger(before)
            || !Number.isSafeInteger(after)
        ) {
            return null;
        }

        const total: number =
            duration + before + after;

        if (
            total < AVAILABILITY_POLICY.MIN_OCCUPIED_MINUTES
            || total > AVAILABILITY_POLICY.MAX_OCCUPIED_MINUTES
        ) {

            return {
                invalidOccupiedDuration: {
                    total,
                    minimum:
                        AVAILABILITY_POLICY.MIN_OCCUPIED_MINUTES,
                    maximum:
                        AVAILABILITY_POLICY.MAX_OCCUPIED_MINUTES
                }
            };
        }

        return null;
    };
}
