import {
    describe,
    expect,
    it
} from 'vitest';

import {
    SupportGrantPermissionCatalog
} from '../models/support-grant-permission.model';

import {
    haveSameSupportGrantPermissionCodes,
    isHistoricalSupportGrantPermissionCodes,
    isSupportGrantPermission,
    isSupportGrantPermissionCatalog,
    isSupportGrantPermissionCode,
    isSupportGrantPermissionSelection,
    isSupportGrantSelectionAllowed,
    normalizeSupportGrantPermissionCatalog,
    normalizeSupportGrantPermissionSelection
} from './support-grant-permission.validator';

describe('SupportGrantPermissionValidator', () => {

    const BOOKING_READ = 'tenant.bookings.read';

    const SERVICE_READ = 'tenant.services.read';

    const PROFESSIONAL_READ = 'tenant.professionals.read';

    const CATALOG: SupportGrantPermissionCatalog = [

        {
            code: BOOKING_READ,
            description: 'Consultar agendamentos'
        },

        {
            code: SERVICE_READ,
            description: 'Consultar serviços'
        },

        {
            code: PROFESSIONAL_READ,
            description: 'Consultar profissionais'
        }
    ];

    function generateCodes(
        count: number
    ): string[] {

        return Array.from(

            { length: count },

            (_, index) => `tenant.test.permission.${index}`
        );
    }

    describe('isSupportGrantPermissionCode', () => {

        it.each([

            BOOKING_READ,

            SERVICE_READ,

            PROFESSIONAL_READ,

            'tenant.future.permission',

            'tenant.' + 'a'.repeat(143)

        ])('deve aceitar o código %s', code => {

            expect(
                isSupportGrantPermissionCode(code)
            ).toBe(true);
        });

        it.each([

            null,

            undefined,

            123,

            true,

            {},

            '',

            ' ',

            'tenant.',

            'platform.support.grant',

            'Tenant.bookings.read',

            ' tenant.bookings.read',

            'tenant.bookings.read ',

            'tenant.bookings. read',

            'tenant.bookings.\nread',

            'tenant.bookings.\u0000read',

            'tenant.' + 'a'.repeat(144)

        ])('deve rejeitar o código inválido %s', value => {

            expect(
                isSupportGrantPermissionCode(value)
            ).toBe(false);
        });
    });

    describe('isSupportGrantPermissionSelection', () => {

        it('deve aceitar uma permissão', () => {

            expect(

                isSupportGrantPermissionSelection([
                    BOOKING_READ
                ])

            ).toBe(true);
        });

        it('deve aceitar múltiplas permissões', () => {

            expect(

                isSupportGrantPermissionSelection([
                    BOOKING_READ,
                    SERVICE_READ
                ])

            ).toBe(true);
        });

        it('deve aceitar exatamente 50 permissões', () => {

            expect(

                isSupportGrantPermissionSelection(
                    generateCodes(50)
                )

            ).toBe(true);
        });

        it('deve rejeitar 51 permissões', () => {

            expect(

                isSupportGrantPermissionSelection(
                    generateCodes(51)
                )

            ).toBe(false);
        });

        it.each([

            null,

            undefined,

            {},

            BOOKING_READ,

            [],

            [null],

            [123],

            [''],

            [BOOKING_READ, BOOKING_READ],

            [BOOKING_READ, 'platform.support.grant'],

            [BOOKING_READ, ' tenant.services.read']

        ])('deve rejeitar a seleção inválida %#', value => {

            expect(

                isSupportGrantPermissionSelection(value)

            ).toBe(false);
        });

        it('deve rejeitar arrays esparsos', () => {

            const selection = new Array<string>(2);

            selection[0] = BOOKING_READ;

            expect(

                isSupportGrantPermissionSelection(selection)

            ).toBe(false);
        });
    });

    describe('isHistoricalSupportGrantPermissionCodes', () => {

        it('deve aceitar histórico sem permissões', () => {

            expect(

                isHistoricalSupportGrantPermissionCodes([])

            ).toBe(true);
        });

        it('deve aceitar histórico com permissões', () => {

            expect(

                isHistoricalSupportGrantPermissionCodes([
                    BOOKING_READ,
                    SERVICE_READ
                ])

            ).toBe(true);
        });

        it('não deve aplicar o limite de criação ao histórico', () => {

            expect(

                isHistoricalSupportGrantPermissionCodes(
                    generateCodes(51)
                )

            ).toBe(true);
        });

        it.each([

            null,

            undefined,

            {},

            [BOOKING_READ, BOOKING_READ],

            ['platform.support.grant'],

            [''],

            [null]

        ])('deve rejeitar histórico inválido %#', value => {

            expect(

                isHistoricalSupportGrantPermissionCodes(value)

            ).toBe(false);
        });
    });

    describe('normalizeSupportGrantPermissionSelection', () => {

        it('deve ordenar os códigos', () => {

            const result =
                normalizeSupportGrantPermissionSelection([
                    SERVICE_READ,
                    BOOKING_READ
                ]);

            expect(result).toEqual([
                BOOKING_READ,
                SERVICE_READ
            ]);
        });

        it('não deve modificar o array original', () => {

            const source = [
                SERVICE_READ,
                BOOKING_READ
            ];

            normalizeSupportGrantPermissionSelection(source);

            expect(source).toEqual([
                SERVICE_READ,
                BOOKING_READ
            ]);
        });

        it('deve produzir uma cópia imutável', () => {

            const source = [BOOKING_READ];

            const result =
                normalizeSupportGrantPermissionSelection(source);

            source.push(SERVICE_READ);

            expect(result).toEqual([BOOKING_READ]);

            expect(Object.isFrozen(result)).toBe(true);

            expect(result).not.toBe(source);
        });

        it.each([

            [],

            null,

            [BOOKING_READ, BOOKING_READ],

            generateCodes(51),

            ['platform.support.grant']

        ])('deve rejeitar normalização inválida %#', value => {

            expect(() =>

                normalizeSupportGrantPermissionSelection(value)

            ).toThrow(TypeError);
        });
    });

    describe('isSupportGrantPermission', () => {

        it('deve aceitar uma permissão válida', () => {

            expect(

                isSupportGrantPermission(CATALOG[0])

            ).toBe(true);
        });

        it.each([

            null,

            undefined,

            {},

            { code: BOOKING_READ },

            { description: 'Agendamentos' },

            { code: BOOKING_READ, description: '' },

            { code: BOOKING_READ, description: ' ' },

            { code: BOOKING_READ, description: null },

            { code: BOOKING_READ, description: 123 },

            {
                code: 'platform.support.grant',
                description: 'Conceder suporte'
            }

        ])('deve rejeitar permissão inválida %#', value => {

            expect(

                isSupportGrantPermission(value)

            ).toBe(false);
        });
    });

    describe('isSupportGrantPermissionCatalog', () => {

        it('deve aceitar um catálogo válido', () => {

            expect(

                isSupportGrantPermissionCatalog(CATALOG)

            ).toBe(true);
        });

        it('deve aceitar catálogo vazio', () => {

            expect(

                isSupportGrantPermissionCatalog([])

            ).toBe(true);
        });

        it('não deve limitar o catálogo a 50 itens', () => {

            const catalog = generateCodes(51).map(code => ({

                code,

                description: 'Permissão de teste'
            }));

            expect(

                isSupportGrantPermissionCatalog(catalog)

            ).toBe(true);
        });

        it('deve aceitar códigos futuros', () => {

            expect(

                isSupportGrantPermissionCatalog([{

                    code: 'tenant.future.permission',

                    description: 'Permissão futura'
                }])

            ).toBe(true);
        });

        it('deve rejeitar códigos duplicados', () => {

            expect(

                isSupportGrantPermissionCatalog([

                    CATALOG[0],

                    {
                        code: BOOKING_READ,
                        description: 'Outra descrição'
                    }
                ])

            ).toBe(false);
        });

        it.each([

            null,

            undefined,

            {},

            BOOKING_READ,

            [null],

            [BOOKING_READ],

            [{ code: BOOKING_READ }],

            [CATALOG[0], {}]

        ])('deve rejeitar catálogo inválido %#', value => {

            expect(

                isSupportGrantPermissionCatalog(value)

            ).toBe(false);
        });

        it('deve rejeitar catálogo esparso', () => {

            const catalog = new Array(2);

            catalog[0] = CATALOG[0];

            expect(

                isSupportGrantPermissionCatalog(catalog)

            ).toBe(false);
        });
    });

    describe('normalizeSupportGrantPermissionCatalog', () => {

        it('deve ordenar o catálogo pelo código', () => {

            const result =
                normalizeSupportGrantPermissionCatalog([
                    CATALOG[1],
                    CATALOG[0]
                ]);

            expect(result.map(item => item.code)).toEqual([
                BOOKING_READ,
                SERVICE_READ
            ]);
        });

        it('deve produzir catálogo e itens imutáveis', () => {

            const result =
                normalizeSupportGrantPermissionCatalog(CATALOG);

            expect(Object.isFrozen(result)).toBe(true);

            for (const permission of result) {

                expect(Object.isFrozen(permission)).toBe(true);
            }
        });

        it('deve preservar as descrições fornecidas', () => {

            const result =
                normalizeSupportGrantPermissionCatalog(CATALOG);

            expect(result[0].description).toBe(
                'Consultar agendamentos'
            );
        });

        it('deve copiar os objetos originais', () => {

            const source = [{

                code: BOOKING_READ,

                description: 'Descrição original'
            }];

            const result =
                normalizeSupportGrantPermissionCatalog(source);

            source[0].description = 'Descrição modificada';

            expect(result[0].description).toBe(
                'Descrição original'
            );

            expect(result[0]).not.toBe(source[0]);
        });

        it('deve normalizar catálogo vazio', () => {

            const result =
                normalizeSupportGrantPermissionCatalog([]);

            expect(result).toEqual([]);

            expect(Object.isFrozen(result)).toBe(true);
        });

        it('deve rejeitar catálogo inválido', () => {

            expect(() =>

                normalizeSupportGrantPermissionCatalog([
                    CATALOG[0],
                    CATALOG[0]
                ])

            ).toThrow(TypeError);
        });
    });

    describe('isSupportGrantSelectionAllowed', () => {

        it('deve aceitar uma permissão do catálogo', () => {

            expect(

                isSupportGrantSelectionAllowed(
                    [BOOKING_READ],
                    CATALOG
                )

            ).toBe(true);
        });

        it('deve aceitar todas as permissões do catálogo', () => {

            expect(

                isSupportGrantSelectionAllowed(
                    CATALOG.map(item => item.code),
                    CATALOG
                )

            ).toBe(true);
        });

        it('deve rejeitar permissão ausente do catálogo', () => {

            expect(

                isSupportGrantSelectionAllowed(
                    ['tenant.financial.read'],
                    CATALOG
                )

            ).toBe(false);
        });

        it('deve rejeitar seleção parcialmente autorizada', () => {

            expect(

                isSupportGrantSelectionAllowed(
                    [
                        BOOKING_READ,
                        'tenant.financial.read'
                    ],
                    CATALOG
                )

            ).toBe(false);
        });

        it('deve rejeitar seleção vazia', () => {

            expect(

                isSupportGrantSelectionAllowed([], CATALOG)

            ).toBe(false);
        });

        it('deve rejeitar catálogo vazio para nova concessão', () => {

            expect(

                isSupportGrantSelectionAllowed(
                    [BOOKING_READ],
                    []
                )

            ).toBe(false);
        });

        it('deve rejeitar catálogo inválido', () => {

            expect(

                isSupportGrantSelectionAllowed(
                    [BOOKING_READ],
                    null
                )

            ).toBe(false);
        });

        it('deve rejeitar seleção duplicada', () => {

            expect(

                isSupportGrantSelectionAllowed(
                    [BOOKING_READ, BOOKING_READ],
                    CATALOG
                )

            ).toBe(false);
        });

        it('deve rejeitar catálogo duplicado', () => {

            expect(

                isSupportGrantSelectionAllowed(
                    [BOOKING_READ],
                    [CATALOG[0], CATALOG[0]]
                )

            ).toBe(false);
        });
    });

    describe('haveSameSupportGrantPermissionCodes', () => {

        it('deve aceitar conjuntos iguais', () => {

            expect(

                haveSameSupportGrantPermissionCodes(
                    [BOOKING_READ],
                    [BOOKING_READ]
                )

            ).toBe(true);
        });

        it('deve ignorar a ordem das permissões', () => {

            expect(

                haveSameSupportGrantPermissionCodes(
                    [BOOKING_READ, SERVICE_READ],
                    [SERVICE_READ, BOOKING_READ]
                )

            ).toBe(true);
        });

        it('deve aceitar dois históricos vazios', () => {

            expect(

                haveSameSupportGrantPermissionCodes([], [])

            ).toBe(true);
        });

        it('deve rejeitar ampliação das permissões', () => {

            expect(

                haveSameSupportGrantPermissionCodes(
                    [BOOKING_READ],
                    [BOOKING_READ, SERVICE_READ]
                )

            ).toBe(false);
        });

        it('deve rejeitar redução das permissões', () => {

            expect(

                haveSameSupportGrantPermissionCodes(
                    [BOOKING_READ, SERVICE_READ],
                    [BOOKING_READ]
                )

            ).toBe(false);
        });

        it('deve rejeitar substituição das permissões', () => {

            expect(

                haveSameSupportGrantPermissionCodes(
                    [BOOKING_READ],
                    [SERVICE_READ]
                )

            ).toBe(false);
        });

        it('deve rejeitar duplicidade no primeiro conjunto', () => {

            expect(

                haveSameSupportGrantPermissionCodes(
                    [BOOKING_READ, BOOKING_READ],
                    [BOOKING_READ, BOOKING_READ]
                )

            ).toBe(false);
        });

        it('deve rejeitar duplicidade no segundo conjunto', () => {

            expect(

                haveSameSupportGrantPermissionCodes(
                    [BOOKING_READ, SERVICE_READ],
                    [BOOKING_READ, BOOKING_READ]
                )

            ).toBe(false);
        });

        it('deve rejeitar primeiro conjunto inválido', () => {

            expect(

                haveSameSupportGrantPermissionCodes(
                    null,
                    [BOOKING_READ]
                )

            ).toBe(false);
        });

        it('deve rejeitar segundo conjunto inválido', () => {

            expect(

                haveSameSupportGrantPermissionCodes(
                    [BOOKING_READ],
                    null
                )

            ).toBe(false);
        });
    });
});
