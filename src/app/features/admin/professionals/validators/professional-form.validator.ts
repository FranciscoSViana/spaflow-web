import {
    AbstractControl,
    ValidationErrors,
    ValidatorFn,
    Validators
} from '@angular/forms';

import {
    catalogNotBlankValidator
} from '../../catalog/validators/catalog-form.validator';

import {
    isCatalogInteger,
    isCatalogPrice,
    isCatalogUuid
} from '../../catalog/validators/catalog-response.validator';

export const PROFESSIONAL_FULL_NAME_MAX_LENGTH = 150;

export const PROFESSIONAL_EMAIL_MAX_LENGTH = 254;

export const PROFESSIONAL_PHONE_MAX_LENGTH = 30;

export const professionalFullNameValidator:
    ValidatorFn = (

        control: AbstractControl

    ): ValidationErrors | null => {

        return catalogNotBlankValidator(control)

            ?? Validators.maxLength(
                PROFESSIONAL_FULL_NAME_MAX_LENGTH
            )(control);
    };

export const professionalEmailValidator:
    ValidatorFn = (

        control: AbstractControl

    ): ValidationErrors | null => {

        const value: unknown = control.value;

        if (
            value === null
            || value === ''
        ) {
            return null;
        }

        if (typeof value !== 'string') {

            return {
                email: true
            };
        }

        return Validators.maxLength(
            PROFESSIONAL_EMAIL_MAX_LENGTH
        )(control)

            ?? Validators.email(control);
    };

export const professionalPhoneValidator:
    ValidatorFn = (

        control: AbstractControl

    ): ValidationErrors | null => {

        const value: unknown = control.value;

        if (
            value === null
            || value === ''
        ) {
            return null;
        }

        if (typeof value !== 'string') {

            return {
                invalidPhone: true
            };
        }

        return Validators.maxLength(
            PROFESSIONAL_PHONE_MAX_LENGTH
        )(control);
    };

export const professionalServiceIdValidator:
    ValidatorFn = (

        control: AbstractControl

    ): ValidationErrors | null => {

        return isCatalogUuid(control.value)

            ? null

            : {
                invalidServiceId: true
            };
    };

export const professionalCustomPriceValidator:
    ValidatorFn = (

        control: AbstractControl

    ): ValidationErrors | null => {

        const value: unknown = control.value;

        if (
            value === null
            || value === ''
        ) {
            return null;
        }

        return isCatalogPrice(value)

            ? null

            : {
                invalidCustomPrice: true
            };
    };

export function professionalCustomDurationValidator(

    minimum: number = 1,

    maximum: number = Number.MAX_SAFE_INTEGER

): ValidatorFn {

    if (
        !Number.isSafeInteger(minimum)

        || !Number.isSafeInteger(maximum)

        || minimum < 1

        || maximum < minimum
    ) {
        throw new Error(
            'Limites de duração inválidos.'
        );
    }

    return (

        control: AbstractControl

    ): ValidationErrors | null => {

        const value: unknown = control.value;

        if (
            value === null
            || value === ''
        ) {
            return null;
        }

        if (
            !isCatalogInteger(value, minimum)
            || value > maximum
        ) {

            return {
                invalidCustomDuration: {

                    minimum,

                    maximum
                }
            };
        }

        return null;
    };
}
