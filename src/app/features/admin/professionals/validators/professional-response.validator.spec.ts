import {
    describe,
    expect,
    it
} from 'vitest';

import {
    Professional
} from '../models/professional.model';

import {
    ProfessionalServiceAssociation
} from '../models/professional-service.model';

import {
    isProfessionalStatus
} from '../models/professional-status.model';

import {
    isProfessional,
    normalizeProfessional,
    normalizeProfessionalPage,
    isProfessionalServiceAssociation,
    normalizeProfessionalService,
    normalizeProfessionalServices
} from './professional-response.validator';

describe('ProfessionalResponseValidator', () => {

    const professionalId =
        '11111111-1111-4111-8111-111111111111';

    const otherId =
        '22222222-2222-4222-8222-222222222222';

    const serviceId =
        '33333333-3333-4333-8333-333333333333';

    const professional: Professional = {

        id: professionalId,

        fullName: 'Ana Oliveira',

        email: 'ana@example.invalid',

        phone: '11999999999',

        biography: 'Massoterapeuta',

        status: 'ACTIVE',

        publicVisible: true,

        createdAt: '2026-12-15T10:00:00Z',

        updatedAt: '2026-12-15T10:00:00Z'
    };

    const association:
        ProfessionalServiceAssociation = {

        professionalId,

        serviceId,

        customPrice: 150,

        customDurationMinutes: 90
    };

    function pageFixture() {

        return {

            content: [professional],

            totalElements: 1,

            totalPages: 1,

            number: 0,

            size: 20,

            numberOfElements: 1,

            first: true,

            last: true,

            empty: false
        };
    }

    describe('Status', () => {

        it.each([
            'ACTIVE',
            'INACTIVE'
        ])('accepts %s', status => {

            expect(
                isProfessionalStatus(status)
            ).toBe(true);
        });

        it.each([
            null,
            undefined,
            '',
            'active',
            'BLOCKED',
            true
        ])('rejects %s', status => {

            expect(
                isProfessionalStatus(status)
            ).toBe(false);
        });
    });

    describe('Professional', () => {

        it('accepts valid professional', () => {

            expect(
                isProfessional(professional)
            ).toBe(true);
        });

        it('accepts nullable optional fields', () => {

            expect(
                isProfessional({

                    ...professional,

                    email: null,

                    phone: null,

                    biography: null
                })
            ).toBe(true);
        });

        it.each([
            null,
            undefined,
            [],
            '',
            1,
            {}
        ])('rejects invalid object %s', value => {

            expect(
                isProfessional(value)
            ).toBe(false);
        });

        it.each([

            {
                id: 'invalid'
            },

            {
                id: '00000000-0000-0000-0000-000000000000'
            },

            {
                fullName: ''
            },

            {
                fullName: '   '
            },

            {
                fullName: 'a'.repeat(151)
            },

            {
                email: 123
            },

            {
                email: 'a'.repeat(255)
            },

            {
                phone: '1'.repeat(31)
            },

            {
                biography: false
            },

            {
                status: 'BLOCKED'
            },

            {
                publicVisible: 'true'
            },

            {
                createdAt: 'invalid'
            },

            {
                updatedAt: null
            }

        ])('rejects invalid fields %o', patch => {

            expect(
                isProfessional({

                    ...professional,

                    ...patch
                })
            ).toBe(false);
        });

        it('returns immutable normalized data', () => {

            const result =
                normalizeProfessional(
                    professional
                );

            expect(result)
                .toEqual(professional);

            expect(
                Object.isFrozen(result)
            ).toBe(true);

            expect(result)
                .not.toBe(professional);
        });

        it('removes unexpected fields', () => {

            const result =
                normalizeProfessional({

                    ...professional,

                    tenantId: otherId,

                    password: 'unexpected'
                });

            expect(result)
                .not.toHaveProperty('tenantId');

            expect(result)
                .not.toHaveProperty('password');
        });

        it('throws for malformed response', () => {

            expect(() =>
                normalizeProfessional({})
            ).toThrow();
        });
    });

    describe('Professional service association', () => {

        it('accepts valid association', () => {

            expect(
                isProfessionalServiceAssociation(
                    association
                )
            ).toBe(true);
        });

        it('accepts default price and duration', () => {

            expect(
                isProfessionalServiceAssociation({

                    ...association,

                    customPrice: null,

                    customDurationMinutes: null
                })
            ).toBe(true);
        });

        it('preserves explicit zero price', () => {

            const result =
                normalizeProfessionalService({

                    ...association,

                    customPrice: 0

                }, professionalId);

            expect(result.customPrice)
                .toBe(0);
        });

        it.each([

            {
                professionalId: 'invalid'
            },

            {
                serviceId: 'invalid'
            },

            {
                customPrice: -1
            },

            {
                customPrice: 10.123
            },

            {
                customPrice: '150'
            },

            {
                customDurationMinutes: 0
            },

            {
                customDurationMinutes: 1.5
            },

            {
                customDurationMinutes: '90'
            }

        ])('rejects invalid association %o', patch => {

            expect(
                isProfessionalServiceAssociation({

                    ...association,

                    ...patch
                })
            ).toBe(false);
        });

        it('rejects another professional', () => {

            expect(() =>
                normalizeProfessionalService(

                    association,

                    otherId
                )
            ).toThrow();
        });

        it('rejects another service', () => {

            expect(() =>
                normalizeProfessionalService(

                    association,

                    professionalId,

                    otherId
                )
            ).toThrow();
        });

        it('returns immutable association', () => {

            const result =
                normalizeProfessionalService(

                    association,

                    professionalId,

                    serviceId
                );

            expect(result)
                .toEqual(association);

            expect(
                Object.isFrozen(result)
            ).toBe(true);
        });

        it('normalizes immutable associations', () => {

            const result =
                normalizeProfessionalServices(

                    [association],

                    professionalId
                );

            expect(result)
                .toEqual([association]);

            expect(
                Object.isFrozen(result)
            ).toBe(true);
        });

        it('accepts empty associations', () => {

            expect(
                normalizeProfessionalServices(

                    [],

                    professionalId
                )
            ).toEqual([]);
        });

        it('rejects duplicate associations', () => {

            expect(() =>
                normalizeProfessionalServices(

                    [association, association],

                    professionalId
                )
            ).toThrow();
        });

        it('rejects non-array association response', () => {

            expect(() =>
                normalizeProfessionalServices(

                    {},

                    professionalId
                )
            ).toThrow();
        });
    });

    describe('Pagination', () => {

        it('normalizes direct page metadata', () => {

            const result =
                normalizeProfessionalPage(

                    pageFixture(),

                    0,

                    20
                );

            expect(result)
                .toEqual(pageFixture());
        });

        it('normalizes nested page metadata', () => {

            const result =
                normalizeProfessionalPage({

                    content: [professional],

                    page: {

                        number: 0,

                        size: 20,

                        totalElements: 1,

                        totalPages: 1
                    }

                }, 0, 20);

            expect(result)
                .toEqual(pageFixture());
        });

        it('returns immutable page and content', () => {

            const result =
                normalizeProfessionalPage(

                    pageFixture(),

                    0,

                    20
                );

            expect(
                Object.isFrozen(result)
            ).toBe(true);

            expect(
                Object.isFrozen(result.content)
            ).toBe(true);

            expect(
                Object.isFrozen(result.content[0])
            ).toBe(true);
        });

        it('accepts empty page', () => {

            const result =
                normalizeProfessionalPage({

                    content: [],

                    totalElements: 0,

                    totalPages: 0,

                    number: 0,

                    size: 20

                }, 0, 20);

            expect(result.empty)
                .toBe(true);

            expect(result.last)
                .toBe(true);

            expect(result.first)
                .toBe(true);
        });

        it.each([

            {
                number: 1
            },

            {
                size: 10
            },

            {
                totalPages: 2
            },

            {
                totalElements: -1
            },

            {
                content: []
            },

            {
                content: null
            },

            {
                first: false
            },

            {
                last: false
            },

            {
                empty: true
            },

            {
                numberOfElements: 2
            }

        ])('rejects invalid page %o', patch => {

            expect(() =>
                normalizeProfessionalPage({

                    ...pageFixture(),

                    ...patch

                }, 0, 20)
            ).toThrow();
        });

        it('rejects duplicate professional IDs', () => {

            expect(() =>
                normalizeProfessionalPage({

                    ...pageFixture(),

                    content: [
                        professional,
                        professional
                    ],

                    totalElements: 2,

                    numberOfElements: 2

                }, 0, 20)
            ).toThrow();
        });
    });
    it('preserves a valid business registration from the professional response', () => {
        const numbered = { ...professional, recordNumber: '9223372036854775807' };
        expect(normalizeProfessional(numbered)).toEqual(numbered);
        expect(() => normalizeProfessional({ ...numbered, recordNumber: professional.id })).toThrow();
    });

});
