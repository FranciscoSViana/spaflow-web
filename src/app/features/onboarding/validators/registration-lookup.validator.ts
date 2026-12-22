import {
    ValidatorFn
} from '@angular/forms';

const CEP_PATTERN =
    /^[0-9]{5}-?[0-9]{3}$/;

const CNPJ_PATTERN =
    /^(?:[A-Za-z0-9]{12}[0-9]{2}|[A-Za-z0-9]{2}\.[A-Za-z0-9]{3}\.[A-Za-z0-9]{3}\/[A-Za-z0-9]{4}-[0-9]{2})$/;

const PHONE_PATTERN =
    /^\+?[0-9() -]+$/;

export function normalizeRegistrationCep(
    input: string
): string | null {

    const value = input.trim();

    if (!CEP_PATTERN.test(value)) {

        return null;
    }

    return value.replace('-', '');
}

export function normalizeRegistrationCnpj(
    input: string
): string | null {

    const value = input.trim();

    if (!CNPJ_PATTERN.test(value)) {

        return null;
    }

    const cnpj = value
        .replace(/[.\/-]/g, '')
        .toUpperCase();

    if (
        [...cnpj].every(character => character === cnpj[0])
    ) {

        return null;
    }

    const firstDigit = calculateCnpjDigit(cnpj, 12);

    const secondDigit = calculateCnpjDigit(cnpj, 13);

    if (
        Number(cnpj[12]) !== firstDigit

        || Number(cnpj[13]) !== secondDigit
    ) {

        return null;
    }

    return cnpj;
}

function calculateCnpjDigit(
    value: string,
    length: number
): number {

    let sum = 0;

    let weight = 2;

    for (
        let index = length - 1;
        index >= 0;
        index--
    ) {

        const digit = value.charCodeAt(index) - 48;

        sum += digit * weight;

        weight = weight === 9
            ? 2
            : weight + 1;
    }

    const remainder = sum % 11;

    return remainder < 2
        ? 0
        : 11 - remainder;
}

export function normalizeRegistrationPhone(
    input: string
): string | null {

    const value = input.trim();

    if (!PHONE_PATTERN.test(value)) {

        return null;
    }

    const digits = value.replace(/[^0-9]/g, '');

    if (value.startsWith('+')) {

        return /^[1-9][0-9]{7,14}$/.test(digits)
            ? `+${digits}`
            : null;
    }

    // Número nacional brasileiro com DDD.
    if (/^[1-9][0-9]{9,10}$/.test(digits)) {

        return `+55${digits}`;
    }

    // Número brasileiro com código do país.
    if (/^55[1-9][0-9]{9,10}$/.test(digits)) {

        return `+${digits}`;
    }

    return null;
}

export const registrationCepValidator: ValidatorFn =
    control => {

        const value: unknown = control.value;

        if (value === '' || value === null) {

            return null;
        }

        return typeof value === 'string'

            && normalizeRegistrationCep(value) !== null

            ? null
            : { invalidCep: true };
    };

export const registrationCnpjValidator: ValidatorFn =
    control => {

        const value: unknown = control.value;

        if (value === '' || value === null) {

            return null;
        }

        return typeof value === 'string'

            && normalizeRegistrationCnpj(value) !== null

            ? null
            : { invalidCnpj: true };
    };

export const registrationPhoneValidator: ValidatorFn =
    control => {

        const value: unknown = control.value;

        if (value === '' || value === null) {

            return null;
        }

        return typeof value === 'string'

            && normalizeRegistrationPhone(value) !== null

            ? null
            : { invalidPhone: true };
    };

export const requiredTrimmedValidator: ValidatorFn =
    control => {

        const value: unknown = control.value;

        return typeof value === 'string'

            && value.trim().length > 0

            ? null
            : { required: true };
    };
