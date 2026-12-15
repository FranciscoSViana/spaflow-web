import {
    FormControl
} from '@angular/forms';

import {
    describe,
    expect,
    it
} from 'vitest';

import {
    professionalFullNameValidator,
    professionalEmailValidator,
    professionalPhoneValidator,
    professionalServiceIdValidator,
    professionalCustomPriceValidator,
    professionalCustomDurationValidator
} from './professional-form.validator';

describe('ProfessionalFormValidator', () => {

    describe('Full name', () => {

        it.each([

            'Ana Oliveira',

            'João da Silva',

            'a'.repeat(150)

        ])('accepts valid name %s', value => {

            expect(
                professionalFullNameValidator(
                    new FormControl(value)
                )
            ).toBeNull();
        });

        it.each([

            '',

            '   ',

            '\t\n',

            'a'.repeat(151),

            null

        ])('rejects invalid name %s', value => {

            expect(
                professionalFullNameValidator(
                    new FormControl(value)
                )
            ).not.toBeNull();
        });
    });

    describe('Email', () => {

        it.each([

            null,

            '',

            'ana@example.invalid',

            'ana.silva@example.com'

        ])('accepts optional or valid email %s', value => {

            expect(
                professionalEmailValidator(
                    new FormControl(value)
                )
            ).toBeNull();
        });

        it.each([

            'invalid',

            'ana@',

            '@example.com',

            'ana silva@example.com',

            'a'.repeat(255) + '@example.com',

            123

        ])('rejects invalid email %s', value => {

            expect(
                professionalEmailValidator(
                    new FormControl(value)
                )
            ).not.toBeNull();
        });
    });

    describe('Phone', () => {

        it.each([

            null,

            '',

            '11999999999',

            '+55 (11) 99999-9999',

            '1'.repeat(30)

        ])('accepts valid phone %s', value => {

            expect(
                professionalPhoneValidator(
                    new FormControl(value)
                )
            ).toBeNull();
        });

        it.each([

            '1'.repeat(31),

            123,

            false

        ])('rejects invalid phone %s', value => {

            expect(
                professionalPhoneValidator(
                    new FormControl(value)
                )
            ).not.toBeNull();
        });
    });

    describe('Service identifier', () => {

        it('accepts valid UUID', () => {

            expect(
                professionalServiceIdValidator(

                    new FormControl(
                        '11111111-1111-4111-8111-111111111111'
                    )
                )
            ).toBeNull();
        });

        it.each([

            null,

            '',

            'invalid',

            '00000000-0000-0000-0000-000000000000'

        ])('rejects invalid UUID %s', value => {

            expect(
                professionalServiceIdValidator(
                    new FormControl(value)
                )
            ).not.toBeNull();
        });
    });

    describe('Custom price', () => {

        it.each([

            null,

            '',

            0,

            150,

            150.50,

            9999999999.99

        ])('accepts valid price %s', value => {

            expect(
                professionalCustomPriceValidator(
                    new FormControl(value)
                )
            ).toBeNull();
        });

        it.each([

            -1,

            10.123,

            10000000000,

            '150',

            Number.NaN,

            Number.POSITIVE_INFINITY

        ])('rejects invalid price %s', value => {

            expect(
                professionalCustomPriceValidator(
                    new FormControl(value)
                )
            ).not.toBeNull();
        });
    });

    describe('Custom duration', () => {

        const validator =
            professionalCustomDurationValidator(
                15,
                180
            );

        it.each([

            null,

            '',

            15,

            60,

            90,

            180

        ])('accepts valid duration %s', value => {

            expect(
                validator(
                    new FormControl(value)
                )
            ).toBeNull();
        });

        it.each([

            0,

            -1,

            14,

            181,

            60.5,

            '60',

            Number.NaN,

            Number.POSITIVE_INFINITY

        ])('rejects invalid duration %s', value => {

            expect(
                validator(
                    new FormControl(value)
                )
            ).not.toBeNull();
        });

        it('rejects inconsistent limits', () => {

            expect(() =>
                professionalCustomDurationValidator(
                    180,
                    15
                )
            ).toThrow();
        });

        it('rejects negative minimum', () => {

            expect(() =>
                professionalCustomDurationValidator(
                    -1,
                    180
                )
            ).toThrow();
        });
    });
});
