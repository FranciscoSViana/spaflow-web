import {
    FormControl
} from '@angular/forms';

import {
    catalogIntegerValidator,
    catalogNotBlankValidator,
    catalogPriceValidator,
    catalogUuidValidator
} from './catalog-form.validator';

describe('CatalogFormValidators', () => {

    describe('catalogNotBlankValidator', () => {

        for (const value of [
            '', ' ', '   ', null
        ]) {

            it(`should reject blank value ${value}`, () => {

                const control = new FormControl(value);

                expect(
                    catalogNotBlankValidator(control)
                ).toEqual({

                    catalogNotBlank: true
                });
            });
        }

        it('should accept a valid name', () => {

            expect(

                catalogNotBlankValidator(

                    new FormControl('Massagens')
                )

            ).toBeNull();
        });
    });

    describe('catalogUuidValidator', () => {

        it('should accept a valid UUID', () => {

            expect(

                catalogUuidValidator(

                    new FormControl(
                        '11111111-1111-4111-8111-111111111111'
                    )
                )

            ).toBeNull();
        });

        for (const value of [

            null,

            '',

            'invalid',

            '00000000-0000-0000-0000-000000000000'

        ]) {

            it(`should reject UUID ${value}`, () => {

                expect(

                    catalogUuidValidator(
                        new FormControl(value)
                    )

                ).toEqual({

                    catalogUuid: true
                });
            });
        }
    });

    describe('catalogPriceValidator', () => {

        for (const value of [

            0,

            180,

            180.50,

            9_999_999_999.99

        ]) {

            it(`should accept price ${value}`, () => {

                expect(

                    catalogPriceValidator(
                        new FormControl(value)
                    )

                ).toBeNull();
            });
        }

        for (const value of [

            -1,

            180.123,

            10_000_000_000,

            Number.NaN,

            Number.POSITIVE_INFINITY,

            null,

            '180'

        ]) {

            it(`should reject price ${value}`, () => {

                expect(

                    catalogPriceValidator(
                        new FormControl(value)
                    )

                ).toEqual({

                    catalogPrice: true
                });
            });
        }
    });

    describe('catalogIntegerValidator', () => {

        const validator =
            catalogIntegerValidator(0, 100);

        for (const value of [

            0,

            50,

            100

        ]) {

            it(`should accept integer ${value}`, () => {

                expect(

                    validator(
                        new FormControl(value)
                    )

                ).toBeNull();
            });
        }

        for (const value of [

            -1,

            101,

            1.5,

            Number.NaN,

            null,

            '10'

        ]) {

            it(`should reject integer ${value}`, () => {

                expect(

                    validator(
                        new FormControl(value)
                    )

                ).toEqual({

                    catalogInteger: {

                        minimum: 0,

                        maximum: 100
                    }
                });
            });
        }
    });
});
