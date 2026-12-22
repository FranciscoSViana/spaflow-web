import {
    FormControl
} from '@angular/forms';

import {
    describe,
    expect,
    it
} from 'vitest';

import {
    normalizeRegistrationCep,
    normalizeRegistrationCnpj,
    normalizeRegistrationPhone,
    registrationCepValidator,
    registrationCnpjValidator,
    registrationPhoneValidator,
    requiredTrimmedValidator
} from './registration-lookup.validator';

describe('RegistrationLookupValidator', () => {

    describe('CEP', () => {

        it.each([
            ['01001000', '01001000'],
            ['01001-000', '01001000'],
            ['01310-100', '01310100']
        ])(
            'should normalize CEP %s',
            (input, expected) => {

                expect(
                    normalizeRegistrationCep(input)
                ).toBe(expected);
            }
        );

        it.each([
            '',
            '123',
            '123456789',
            '12345A78',
            '1234-5678',
            '../01001000'
        ])(
            'should reject invalid CEP %s',
            input => {

                expect(
                    normalizeRegistrationCep(input)
                ).toBeNull();
            }
        );

        it('should allow an optional empty CEP', () => {

            expect(
                registrationCepValidator(new FormControl(''))
            ).toBeNull();
        });

        it('should reject an invalid CEP control', () => {

            expect(
                registrationCepValidator(new FormControl('123'))
            ).toEqual({ invalidCep: true });
        });

        it('should accept a valid CEP control', () => {

            expect(
                registrationCepValidator(
                    new FormControl('01001-000')
                )
            ).toBeNull();
        });
    });

    describe('CNPJ', () => {

        it.each([
            ['11222333000181', '11222333000181'],
            ['11.222.333/0001-81', '11222333000181'],
            ['12ABC34501DE35', '12ABC34501DE35'],
            ['12.abc.345/01de-35', '12ABC34501DE35']
        ])(
            'should normalize CNPJ %s',
            (input, expected) => {

                expect(
                    normalizeRegistrationCnpj(input)
                ).toBe(expected);
            }
        );

        it.each([
            '',
            '123',
            '11111111111111',
            '00000000000000',
            '99999999999999',
            '11222333000180',
            '11222333000191',
            '12ABC34501DE34',
            '12ABC34501DEAB',
            '11-222-333-0001-81'
        ])(
            'should reject invalid CNPJ %s',
            input => {

                expect(
                    normalizeRegistrationCnpj(input)
                ).toBeNull();
            }
        );

        it('should allow an optional empty CNPJ', () => {

            expect(
                registrationCnpjValidator(new FormControl(''))
            ).toBeNull();
        });

        it('should reject invalid CNPJ control', () => {

            expect(
                registrationCnpjValidator(
                    new FormControl('123')
                )
            ).toEqual({ invalidCnpj: true });
        });

        it('should accept valid CNPJ control', () => {

            expect(
                registrationCnpjValidator(
                    new FormControl('11222333000181')
                )
            ).toBeNull();
        });
    });

    describe('Phone', () => {

        it.each([
            ['11999999999', '+5511999999999'],
            ['(11) 99999-9999', '+5511999999999'],
            ['+55 11 99999-9999', '+5511999999999'],
            ['5511999999999', '+5511999999999'],
            ['1133334444', '+551133334444'],
            ['+12025550123', '+12025550123']
        ])(
            'should normalize phone %s',
            (input, expected) => {

                expect(
                    normalizeRegistrationPhone(input)
                ).toBe(expected);
            }
        );

        it.each([
            '',
            '123',
            'abcdef',
            '+0000000000',
            '++5511999999999',
            '+551199999999999999',
            '119999999'
        ])(
            'should reject invalid phone %s',
            input => {

                expect(
                    normalizeRegistrationPhone(input)
                ).toBeNull();
            }
        );

        it('should allow an optional empty phone', () => {

            expect(
                registrationPhoneValidator(new FormControl(''))
            ).toBeNull();
        });

        it('should reject invalid phone control', () => {

            expect(
                registrationPhoneValidator(
                    new FormControl('123')
                )
            ).toEqual({ invalidPhone: true });
        });

        it('should accept valid phone control', () => {

            expect(
                registrationPhoneValidator(
                    new FormControl('(11) 99999-9999')
                )
            ).toBeNull();
        });
    });

    describe('Required trimmed text', () => {

        it.each([
            '',
            ' ',
            '   ',
            null
        ])(
            'should reject blank text',
            input => {

                expect(
                    requiredTrimmedValidator(new FormControl(input))
                ).toEqual({ required: true });
            }
        );

        it('should accept non-blank text', () => {

            expect(
                requiredTrimmedValidator(
                    new FormControl(' SpaFlow ')
                )
            ).toBeNull();
        });
    });
});
