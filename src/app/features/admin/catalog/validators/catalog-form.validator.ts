import {
    AbstractControl,
    ValidationErrors,
    ValidatorFn
} from '@angular/forms';

import {
    isCatalogInteger,
    isCatalogPrice,
    isCatalogUuid
} from './catalog-response.validator';

export function catalogNotBlankValidator(
    control: AbstractControl
): ValidationErrors | null {

    const value: unknown = control.value;

    if (
        typeof value !== 'string'
        || value.trim().length === 0
    ) {

        return {

            catalogNotBlank: true
        };
    }

    return null;
}

export function catalogUuidValidator(
    control: AbstractControl
): ValidationErrors | null {

    const value: unknown = control.value;

    return isCatalogUuid(value)

        ? null

        : {

            catalogUuid: true
        };
}

export function catalogPriceValidator(
    control: AbstractControl
): ValidationErrors | null {

    const value: unknown = control.value;

    return isCatalogPrice(value)

        ? null

        : {

            catalogPrice: true
        };
}

export function catalogIntegerValidator(
    minimum = 0,
    maximum = Number.MAX_SAFE_INTEGER
): ValidatorFn {

    return (
        control: AbstractControl
    ): ValidationErrors | null => {

        const value: unknown = control.value;

        if (
            !isCatalogInteger(value, minimum)
            || value > maximum
        ) {

            return {

                catalogInteger: {

                    minimum,

                    maximum
                }
            };
        }

        return null;
    };
}
