import {
    FormControl,
    FormGroup
} from '@angular/forms';

import {
    describe,
    expect,
    it
} from 'vitest';

import {
    availabilityProfessionalValidator,
    availabilityRequiredProfessionalValidator,
    availabilityDayValidator,
    availabilityLocalTimeValidator,
    availabilityLocalDateValidator,
    availabilityInstantValidator,
    availabilityBlockReasonValidator,
    availabilityIntegerValidator,
    availabilityWeeklyHoursRangeValidator,
    availabilityInstantRangeValidator,
    availabilityDurationValidator,
    availabilityBufferValidator,
    availabilitySlotStepValidator,
    availabilityOccupiedDurationValidator
} from './availability-form.validator';

describe('AvailabilityFormValidator', () => {

    const professionalId =
        '11111111-1111-4111-8111-111111111111';

    function control(value: unknown): FormControl<unknown> {

        return new FormControl<unknown>(value);
    }

    it.each([
        null,
        '',
        professionalId
    ])('should accept optional professional %s', (value) => {

        expect(
            availabilityProfessionalValidator(control(value))
        ).toBeNull();
    });

    it.each([
        'invalid',
        123,
        '00000000-0000-0000-0000-000000000000'
    ])('should reject invalid professional %s', (value) => {

        expect(
            availabilityProfessionalValidator(control(value))
        ).not.toBeNull();
    });

    it.each([
        null,
        '',
        'invalid'
    ])('should reject missing required professional %s', (value) => {

        expect(
            availabilityRequiredProfessionalValidator(
                control(value)
            )
        ).not.toBeNull();
    });

    it('should accept required professional', () => {

        expect(
            availabilityRequiredProfessionalValidator(
                control(professionalId)
            )
        ).toBeNull();
    });

    it.each([
        'MONDAY',
        'TUESDAY',
        'WEDNESDAY',
        'THURSDAY',
        'FRIDAY',
        'SATURDAY',
        'SUNDAY'
    ])('should accept day %s', (value) => {

        expect(
            availabilityDayValidator(control(value))
        ).toBeNull();
    });

    it.each([
        '',
        'monday',
        'SEGUNDA',
        null,
        1
    ])('should reject day %s', (value) => {

        expect(
            availabilityDayValidator(control(value))
        ).not.toBeNull();
    });

    it.each([
        '00:00',
        '09:00',
        '23:59:59'
    ])('should accept local time %s', (value) => {

        expect(
            availabilityLocalTimeValidator(control(value))
        ).toBeNull();
    });

    it.each([
        '24:00',
        '09:60',
        '',
        null
    ])('should reject local time %s', (value) => {

        expect(
            availabilityLocalTimeValidator(control(value))
        ).not.toBeNull();
    });

    it('should accept valid local date', () => {

        expect(
            availabilityLocalDateValidator(
                control('2026-12-18')
            )
        ).toBeNull();
    });

    it('should reject invalid local date', () => {

        expect(
            availabilityLocalDateValidator(
                control('2026-02-30')
            )
        ).not.toBeNull();
    });

    it('should accept canonical instant', () => {

        expect(
            availabilityInstantValidator(
                control('2026-12-18T12:00:00Z')
            )
        ).toBeNull();
    });

    it('should reject local datetime as instant', () => {

        expect(
            availabilityInstantValidator(
                control('2026-12-18T09:00')
            )
        ).not.toBeNull();
    });

    it.each([
        null,
        '',
        'Manutenção',
        'a'.repeat(255)
    ])('should accept valid reason', (value) => {

        expect(
            availabilityBlockReasonValidator(control(value))
        ).toBeNull();
    });

    it.each([
        123,
        {},
        'a'.repeat(256)
    ])('should reject invalid reason', (value) => {

        expect(
            availabilityBlockReasonValidator(control(value))
        ).not.toBeNull();
    });

    it.each([
        5,
        60,
        480
    ])('should accept duration %s', (value) => {

        expect(
            availabilityDurationValidator(control(value))
        ).toBeNull();
    });

    it.each([
        0,
        4,
        481,
        -1,
        5.5,
        '60',
        null,
        NaN,
        Infinity
    ])('should reject duration %s', (value) => {

        expect(
            availabilityDurationValidator(control(value))
        ).not.toBeNull();
    });

    it.each([
        0,
        15,
        240
    ])('should accept buffer %s', (value) => {

        expect(
            availabilityBufferValidator(control(value))
        ).toBeNull();
    });

    it.each([
        -1,
        241,
        0.5,
        '0'
    ])('should reject buffer %s', (value) => {

        expect(
            availabilityBufferValidator(control(value))
        ).not.toBeNull();
    });

    it.each([
        5,
        15,
        120
    ])('should accept slot step %s', (value) => {

        expect(
            availabilitySlotStepValidator(control(value))
        ).toBeNull();
    });

    it.each([
        4,
        121,
        5.5,
        null
    ])('should reject slot step %s', (value) => {

        expect(
            availabilitySlotStepValidator(control(value))
        ).not.toBeNull();
    });

    it('should reject invalid validator limits', () => {

        expect(() =>
            availabilityIntegerValidator(10, 5)
        ).toThrow();
    });

    function hoursGroup(
        start: string,
        end: string
    ): FormGroup {

        return new FormGroup(
            {
                start: new FormControl(start),
                end: new FormControl(end)
            },
            {
                validators:
                    availabilityWeeklyHoursRangeValidator()
            }
        );
    }

    it('should accept valid weekly hours range', () => {

        expect(
            hoursGroup('09:00', '18:00').valid
        ).toBe(true);
    });

    it('should reject equal weekly hours', () => {

        expect(
            hoursGroup('09:00', '09:00').errors
        ).toEqual({
            invalidWeeklyHoursRange: true
        });
    });

    it('should reject inverted weekly hours', () => {

        expect(
            hoursGroup('18:00', '09:00').valid
        ).toBe(false);
    });

    it('should defer malformed time to field validator', () => {

        expect(
            hoursGroup('invalid', '09:00').errors
        ).toBeNull();
    });

    function instantGroup(
        start: string,
        end: string
    ): FormGroup {

        return new FormGroup(
            {
                start: new FormControl(start),
                end: new FormControl(end)
            },
            {
                validators:
                    availabilityInstantRangeValidator()
            }
        );
    }

    it('should accept valid instant range', () => {

        expect(
            instantGroup(
                '2026-12-18T12:00:00Z',
                '2026-12-18T13:00:00Z'
            ).valid
        ).toBe(true);
    });

    it('should reject equivalent instants', () => {

        expect(
            instantGroup(
                '2026-12-18T12:00:00Z',
                '2026-12-18T09:00:00-03:00'
            ).valid
        ).toBe(false);
    });

    it('should reject inverted instant range', () => {

        expect(
            instantGroup(
                '2026-12-18T13:00:00Z',
                '2026-12-18T12:00:00Z'
            ).valid
        ).toBe(false);
    });

    function occupiedGroup(
        duration: number,
        before: number,
        after: number
    ): FormGroup {

        return new FormGroup(
            {
                durationMinutes:
                    new FormControl(duration),

                bufferBeforeMinutes:
                    new FormControl(before),

                bufferAfterMinutes:
                    new FormControl(after)
            },
            {
                validators:
                    availabilityOccupiedDurationValidator()
            }
        );
    }

    it('should accept minimum occupied duration', () => {

        expect(
            occupiedGroup(5, 0, 0).valid
        ).toBe(true);
    });

    it('should accept maximum occupied duration', () => {

        expect(
            occupiedGroup(480, 240, 240).valid
        ).toBe(true);
    });

    it('should reject excessive occupied duration', () => {

        expect(
            occupiedGroup(480, 240, 241).valid
        ).toBe(false);
    });

    it('should reject insufficient occupied duration', () => {

        expect(
            occupiedGroup(4, 0, 0).valid
        ).toBe(false);
    });
});
