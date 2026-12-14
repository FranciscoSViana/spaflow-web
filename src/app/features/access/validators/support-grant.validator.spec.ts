import {
    describe,
    expect,
    it
} from 'vitest';

import {
    SupportGrant
} from '../models/support-grant.model';

import {
    CreateSupportGrantRequest,
    SupportGrantQueryRequest
} from '../requests/support-grant.request';

import {
    SupportGrantPageResponse
} from '../responses/support-grant.response';

import {
    isCreateSupportGrantRequest,

    isCreatedSupportGrantResponse,

    isSupportGrant,

    isSupportGrantInstant,

    isSupportGrantPageResponse,

    isSupportGrantQueryRequest,

    isSupportGrantStatus,

    normalizeCreateSupportGrantRequest

} from './support-grant.validator';

describe('SupportGrantValidator', () => {

    const NOW = Date.parse(
        '2026-12-14T12:00:00Z'
    );

    const GRANT_ID =
        '11111111-1111-4111-8111-111111111111';

    const USER_ID =
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    const TENANT_ID =
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    const OWNER_ID =
        'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

    const OTHER_ID =
        'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

    const BOOKING_READ =
        'tenant.bookings.read';

    const SERVICE_READ =
        'tenant.services.read';

    const FINANCIAL_READ =
        'tenant.financial.read';

    const CREATED_AT =
        '2026-12-14T12:00:00Z';

    const EXPIRES_AT =
        '2026-12-14T14:00:00Z';

    const REASON =
        'Investigação de agendamentos.';

    function createRequest(

        overrides: Partial<CreateSupportGrantRequest> = {}

    ): CreateSupportGrantRequest {

        return {

            userId: USER_ID,

            tenantId: TENANT_ID,

            reason: REASON,

            expiresAt: EXPIRES_AT,

            permissionCodes: [
                BOOKING_READ,
                SERVICE_READ
            ],

            ...overrides
        };
    }

    function createGrant(

        overrides: Partial<SupportGrant> = {}

    ): SupportGrant {

        return {

            id: GRANT_ID,

            userId: USER_ID,

            tenantId: TENANT_ID,

            grantedBy: OWNER_ID,

            reason: REASON,

            expiresAt: EXPIRES_AT,

            revokedAt: null,

            createdAt: CREATED_AT,

            status: 'ACTIVE',

            permissionCodes: [
                BOOKING_READ,
                SERVICE_READ
            ],

            ...overrides
        };
    }

    function createQuery(

        overrides: Partial<SupportGrantQueryRequest> = {}

    ): SupportGrantQueryRequest {

        return {

            page: 0,

            size: 20,

            ...overrides
        };
    }

    function createPage(

        overrides: Partial<SupportGrantPageResponse> = {}

    ): SupportGrantPageResponse {

        return {

            content: [
                createGrant()
            ],

            page: 0,

            size: 20,

            totalElements: 1,

            totalPages: 1,

            ...overrides
        };
    }

    function generateCodes(
        count: number
    ): string[] {

        return Array.from(

            { length: count },

            (_, index) =>
                `tenant.test.permission.${index}`
        );
    }

    describe('isSupportGrantStatus', () => {

        it.each([

            'ACTIVE',

            'EXPIRED',

            'REVOKED'

        ])('deve aceitar o estado %s', status => {

            expect(

                isSupportGrantStatus(status)

            ).toBe(true);
        });

        it.each([

            null,

            undefined,

            '',

            'active',

            'PENDING',

            'CANCELLED',

            123

        ])('deve rejeitar estado inválido %s', status => {

            expect(

                isSupportGrantStatus(status)

            ).toBe(false);
        });
    });

    describe('isSupportGrantInstant', () => {

        it.each([

            '2026-12-14T12:00:00Z',

            '2026-12-14T12:00:00.123Z',

            '2026-12-14T12:00:00.123456789Z',

            '2028-02-29T12:00:00Z'

        ])('deve aceitar data UTC %s', value => {

            expect(

                isSupportGrantInstant(value)

            ).toBe(true);
        });

        it.each([

            null,

            undefined,

            123,

            '',

            '2026-12-14',

            '2026-12-14T12:00:00',

            '2026-12-14T12:00:00-03:00',

            '2026-02-29T12:00:00Z',

            '2026-04-31T12:00:00Z',

            '2026-12-14T25:00:00Z',

            '2026-12-14T12:00:00.1234567890Z'

        ])('deve rejeitar data inválida %s', value => {

            expect(

                isSupportGrantInstant(value)

            ).toBe(false);
        });
    });

    describe('isCreateSupportGrantRequest', () => {

        it('deve aceitar requisição válida', () => {

            expect(

                isCreateSupportGrantRequest(
                    createRequest(),
                    NOW
                )

            ).toBe(true);
        });

        it('deve aceitar uma permissão', () => {

            expect(

                isCreateSupportGrantRequest(

                    createRequest({

                        permissionCodes: [
                            BOOKING_READ
                        ]
                    }),

                    NOW
                )

            ).toBe(true);
        });

        it('deve aceitar 50 permissões', () => {

            expect(

                isCreateSupportGrantRequest(

                    createRequest({

                        permissionCodes: generateCodes(50)
                    }),

                    NOW
                )

            ).toBe(true);
        });

        it.each([

            [],

            generateCodes(51),

            [BOOKING_READ, BOOKING_READ],

            ['platform.support.grant'],

            ['tenant.'],

            [' tenant.bookings.read'],

            ['tenant.bookings.read '],

            [BOOKING_READ, '']

        ])('deve rejeitar seleção inválida %#', (...codes) => {

            expect(

                isCreateSupportGrantRequest(

                    createRequest({

                        permissionCodes: codes
                    }),

                    NOW
                )

            ).toBe(false);
        });

        it('deve rejeitar permissões ausentes', () => {

            const {

                permissionCodes,

                ...request

            } = createRequest();

            expect(permissionCodes.length).toBeGreaterThan(0);

            expect(

                isCreateSupportGrantRequest(
                    request,
                    NOW
                )

            ).toBe(false);
        });

        it.each([

            null,

            undefined,

            BOOKING_READ,

            {},

            [null],

            [123]

        ])('deve rejeitar formato de permissões inválido %#', value => {

            expect(

                isCreateSupportGrantRequest(

                    {

                        ...createRequest(),

                        permissionCodes: value
                    },

                    NOW
                )

            ).toBe(false);
        });

        it('deve rejeitar beneficiário inválido', () => {

            expect(

                isCreateSupportGrantRequest(

                    createRequest({
                        userId: 'invalid'
                    }),

                    NOW
                )

            ).toBe(false);
        });

        it('deve rejeitar estabelecimento inválido', () => {

            expect(

                isCreateSupportGrantRequest(

                    createRequest({
                        tenantId: 'invalid'
                    }),

                    NOW
                )

            ).toBe(false);
        });

        it.each([

            '',

            ' ',

            'a'.repeat(501)

        ])('deve rejeitar justificativa inválida %#', reason => {

            expect(

                isCreateSupportGrantRequest(

                    createRequest({ reason }),

                    NOW
                )

            ).toBe(false);
        });

        it('deve aceitar justificativa com 500 caracteres', () => {

            expect(

                isCreateSupportGrantRequest(

                    createRequest({
                        reason: 'a'.repeat(500)
                    }),

                    NOW
                )

            ).toBe(true);
        });

        it('deve aceitar duração de exatamente 24 horas', () => {

            expect(

                isCreateSupportGrantRequest(

                    createRequest({

                        expiresAt:
                            '2026-12-15T12:00:00Z'
                    }),

                    NOW
                )

            ).toBe(true);
        });

        it.each([

            '2026-12-14T11:59:59Z',

            '2026-12-14T12:00:00Z',

            '2026-12-15T12:00:00.001Z'

        ])('deve rejeitar validade fora do intervalo %s', expiresAt => {

            expect(

                isCreateSupportGrantRequest(

                    createRequest({ expiresAt }),

                    NOW
                )

            ).toBe(false);
        });

        it('deve rejeitar relógio inválido', () => {

            expect(

                isCreateSupportGrantRequest(
                    createRequest(),
                    Number.NaN
                )

            ).toBe(false);
        });
    });

    describe('normalizeCreateSupportGrantRequest', () => {

        it('deve normalizar identificadores e justificativa', () => {

            const result =
                normalizeCreateSupportGrantRequest(

                    createRequest({

                        userId: USER_ID.toUpperCase(),

                        tenantId: TENANT_ID.toUpperCase(),

                        reason: `  ${REASON}  `
                    }),

                    NOW
                );

            expect(result.userId).toBe(USER_ID);

            expect(result.tenantId).toBe(TENANT_ID);

            expect(result.reason).toBe(REASON);
        });

        it('deve ordenar as permissões', () => {

            const result =
                normalizeCreateSupportGrantRequest(

                    createRequest({

                        permissionCodes: [
                            SERVICE_READ,
                            BOOKING_READ
                        ]
                    }),

                    NOW
                );

            expect(result.permissionCodes).toEqual([

                BOOKING_READ,

                SERVICE_READ
            ]);
        });

        it('deve produzir requisição imutável', () => {

            const result =
                normalizeCreateSupportGrantRequest(

                    createRequest(),

                    NOW
                );

            expect(
                Object.isFrozen(result)
            ).toBe(true);

            expect(
                Object.isFrozen(result.permissionCodes)
            ).toBe(true);
        });

        it('deve preservar o array original', () => {

            const codes = [

                SERVICE_READ,

                BOOKING_READ
            ];

            const result =
                normalizeCreateSupportGrantRequest(

                    createRequest({

                        permissionCodes: codes
                    }),

                    NOW
                );

            expect(codes).toEqual([

                SERVICE_READ,

                BOOKING_READ
            ]);

            codes.push(FINANCIAL_READ);

            expect(result.permissionCodes).toEqual([

                BOOKING_READ,

                SERVICE_READ
            ]);
        });

        it('deve rejeitar seleção vazia', () => {

            expect(() =>

                normalizeCreateSupportGrantRequest(

                    createRequest({

                        permissionCodes: []
                    }),

                    NOW
                )

            ).toThrow(TypeError);
        });

        it('deve rejeitar seleção duplicada', () => {

            expect(() =>

                normalizeCreateSupportGrantRequest(

                    createRequest({

                        permissionCodes: [
                            BOOKING_READ,
                            BOOKING_READ
                        ]
                    }),

                    NOW
                )

            ).toThrow(TypeError);
        });

        it('deve rejeitar expiração inválida', () => {

            expect(() =>

                normalizeCreateSupportGrantRequest(

                    createRequest({

                        expiresAt: CREATED_AT
                    }),

                    NOW
                )

            ).toThrow(TypeError);
        });
    });

    describe('isSupportGrant', () => {

        it('deve aceitar concessão ativa válida', () => {

            expect(

                isSupportGrant(createGrant())

            ).toBe(true);
        });

        it('deve rejeitar concessão ativa sem permissões', () => {

            expect(

                isSupportGrant(

                    createGrant({

                        permissionCodes: []
                    })
                )

            ).toBe(false);
        });

        it('deve aceitar concessão expirada histórica', () => {

            expect(

                isSupportGrant(

                    createGrant({

                        status: 'EXPIRED',

                        permissionCodes: []
                    })
                )

            ).toBe(true);
        });

        it('deve aceitar concessão revogada histórica', () => {

            expect(

                isSupportGrant(

                    createGrant({

                        status: 'REVOKED',

                        revokedAt:
                            '2026-12-14T13:00:00Z',

                        permissionCodes: []
                    })
                )

            ).toBe(true);
        });

        it('deve preservar permissões de concessão revogada', () => {

            expect(

                isSupportGrant(

                    createGrant({

                        status: 'REVOKED',

                        revokedAt:
                            '2026-12-14T13:00:00Z',

                        permissionCodes: [
                            BOOKING_READ,
                            SERVICE_READ
                        ]
                    })
                )

            ).toBe(true);
        });

        it('deve aceitar histórico com mais de 50 permissões', () => {

            expect(

                isSupportGrant(

                    createGrant({

                        status: 'EXPIRED',

                        permissionCodes: generateCodes(51)
                    })
                )

            ).toBe(true);
        });

        it.each([

            'ACTIVE',

            'EXPIRED',

            'REVOKED'

        ] as const)('deve rejeitar duplicidade no estado %s', status => {

            expect(

                isSupportGrant(

                    createGrant({

                        status,

                        revokedAt: status === 'REVOKED'
                            ? '2026-12-14T13:00:00Z'
                            : null,

                        permissionCodes: [
                            BOOKING_READ,
                            BOOKING_READ
                        ]
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar permissões ausentes', () => {

            const {

                permissionCodes,

                ...grant

            } = createGrant();

            expect(permissionCodes.length).toBeGreaterThan(0);

            expect(

                isSupportGrant(grant)

            ).toBe(false);
        });

        it.each([

            null,

            undefined,

            {},

            BOOKING_READ,

            [null],

            ['platform.support.grant']

        ])('deve rejeitar permissões inválidas %#', value => {

            expect(

                isSupportGrant({

                    ...createGrant(),

                    permissionCodes: value
                })

            ).toBe(false);
        });

        it('deve rejeitar concessão revogada sem data de revogação', () => {

            expect(

                isSupportGrant(

                    createGrant({

                        status: 'REVOKED',

                        revokedAt: null
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar concessão ativa com data de revogação', () => {

            expect(

                isSupportGrant(

                    createGrant({

                        revokedAt:
                            '2026-12-14T13:00:00Z'
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar concessão expirada com data de revogação', () => {

            expect(

                isSupportGrant(

                    createGrant({

                        status: 'EXPIRED',

                        revokedAt:
                            '2026-12-14T13:00:00Z'
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar revogação anterior à criação', () => {

            expect(

                isSupportGrant(

                    createGrant({

                        status: 'REVOKED',

                        revokedAt:
                            '2026-12-14T11:00:00Z'
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar expiração igual à criação', () => {

            expect(

                isSupportGrant(

                    createGrant({

                        expiresAt: CREATED_AT
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar expiração anterior à criação', () => {

            expect(

                isSupportGrant(

                    createGrant({

                        expiresAt:
                            '2026-12-14T11:00:00Z'
                    })
                )

            ).toBe(false);
        });
    });

    describe('isCreatedSupportGrantResponse', () => {

        it('deve aceitar resposta correspondente à requisição', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant(),

                    createRequest()
                )

            ).toBe(true);
        });

        it('deve aceitar permissões em ordem diferente', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        permissionCodes: [
                            SERVICE_READ,
                            BOOKING_READ
                        ]
                    }),

                    createRequest()
                )

            ).toBe(true);
        });

        it('deve rejeitar ampliação de permissões', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        permissionCodes: [
                            BOOKING_READ,
                            SERVICE_READ,
                            FINANCIAL_READ
                        ]
                    }),

                    createRequest()
                )

            ).toBe(false);
        });

        it('deve rejeitar redução de permissões', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        permissionCodes: [
                            BOOKING_READ
                        ]
                    }),

                    createRequest()
                )

            ).toBe(false);
        });

        it('deve rejeitar substituição de permissões', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        permissionCodes: [
                            BOOKING_READ,
                            FINANCIAL_READ
                        ]
                    }),

                    createRequest()
                )

            ).toBe(false);
        });

        it('deve rejeitar beneficiário divergente', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        userId: OTHER_ID
                    }),

                    createRequest()
                )

            ).toBe(false);
        });

        it('deve rejeitar estabelecimento divergente', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        tenantId: OTHER_ID
                    }),

                    createRequest()
                )

            ).toBe(false);
        });

        it('deve rejeitar justificativa divergente', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        reason: 'Outra justificativa'
                    }),

                    createRequest()
                )

            ).toBe(false);
        });

        it('deve rejeitar validade divergente', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        expiresAt:
                            '2026-12-14T15:00:00Z'
                    }),

                    createRequest()
                )

            ).toBe(false);
        });

        it('deve aceitar representação equivalente de data UTC', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        expiresAt:
                            '2026-12-14T14:00:00.000Z'
                    }),

                    createRequest()
                )

            ).toBe(true);
        });

        it('deve aceitar resposta expirada com permissões preservadas', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        status: 'EXPIRED'
                    }),

                    createRequest()
                )

            ).toBe(true);
        });

        it('deve rejeitar resposta expirada sem permissões solicitadas', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        status: 'EXPIRED',

                        permissionCodes: []
                    }),

                    createRequest()
                )

            ).toBe(false);
        });

        it('deve rejeitar resposta revogada', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant({

                        status: 'REVOKED',

                        revokedAt:
                            '2026-12-14T13:00:00Z'
                    }),

                    createRequest()
                )

            ).toBe(false);
        });

        it('deve rejeitar requisição esperada sem permissões', () => {

            expect(

                isCreatedSupportGrantResponse(

                    createGrant(),

                    createRequest({

                        permissionCodes: []
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar resposta nula', () => {

            expect(

                isCreatedSupportGrantResponse(

                    null,

                    createRequest()
                )

            ).toBe(false);
        });
    });

    describe('isSupportGrantQueryRequest', () => {

        it('deve aceitar consulta paginada', () => {

            expect(

                isSupportGrantQueryRequest(
                    createQuery()
                )

            ).toBe(true);
        });

        it('deve aceitar todos os filtros', () => {

            expect(

                isSupportGrantQueryRequest(

                    createQuery({

                        userId: USER_ID,

                        tenantId: TENANT_ID,

                        status: 'ACTIVE'
                    })
                )

            ).toBe(true);
        });

        it('deve rejeitar página negativa', () => {

            expect(

                isSupportGrantQueryRequest(

                    createQuery({
                        page: -1
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar tamanho zero', () => {

            expect(

                isSupportGrantQueryRequest(

                    createQuery({
                        size: 0
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar beneficiário inválido', () => {

            expect(

                isSupportGrantQueryRequest(

                    createQuery({
                        userId: 'invalid'
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar estabelecimento inválido', () => {

            expect(

                isSupportGrantQueryRequest(

                    createQuery({
                        tenantId: 'invalid'
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar estado inválido', () => {

            expect(

                isSupportGrantQueryRequest({

                    ...createQuery(),

                    status: 'PENDING'
                })

            ).toBe(false);
        });
    });

    describe('isSupportGrantPageResponse', () => {

        it('deve aceitar página válida', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage(),

                    createQuery()
                )

            ).toBe(true);
        });

        it('deve aceitar página vazia', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage({

                        content: [],

                        totalElements: 0,

                        totalPages: 0
                    }),

                    createQuery()
                )

            ).toBe(true);
        });

        it('deve aceitar concessão histórica revogada', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage({

                        content: [

                            createGrant({

                                status: 'REVOKED',

                                revokedAt:
                                    '2026-12-14T13:00:00Z',

                                permissionCodes: []
                            })
                        ]
                    }),

                    createQuery({

                        status: 'REVOKED'
                    })
                )

            ).toBe(true);
        });

        it('deve rejeitar concessão ativa sem permissões', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage({

                        content: [

                            createGrant({

                                permissionCodes: []
                            })
                        ]
                    }),

                    createQuery()
                )

            ).toBe(false);
        });

        it('deve rejeitar permissões duplicadas em uma concessão', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage({

                        content: [

                            createGrant({

                                permissionCodes: [
                                    BOOKING_READ,
                                    BOOKING_READ
                                ]
                            })
                        ]
                    }),

                    createQuery()
                )

            ).toBe(false);
        });

        it('deve rejeitar identificadores duplicados', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage({

                        content: [

                            createGrant(),

                            createGrant()
                        ],

                        totalElements: 2
                    }),

                    createQuery()
                )

            ).toBe(false);
        });

        it('deve rejeitar página divergente', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage({

                        page: 1
                    }),

                    createQuery()
                )

            ).toBe(false);
        });

        it('deve rejeitar tamanho divergente', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage({

                        size: 50
                    }),

                    createQuery()
                )

            ).toBe(false);
        });

        it('deve rejeitar total de páginas inconsistente', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage({

                        totalPages: 2
                    }),

                    createQuery()
                )

            ).toBe(false);
        });

        it('deve rejeitar quantidade de itens inconsistente', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage({

                        content: []
                    }),

                    createQuery()
                )

            ).toBe(false);
        });

        it('deve rejeitar beneficiário diferente do filtro', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage(),

                    createQuery({

                        userId: OTHER_ID
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar estabelecimento diferente do filtro', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage(),

                    createQuery({

                        tenantId: OTHER_ID
                    })
                )

            ).toBe(false);
        });

        it('deve aceitar expiração durante consulta de ativos', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage({

                        content: [

                            createGrant({

                                status: 'EXPIRED'
                            })
                        ]
                    }),

                    createQuery({

                        status: 'ACTIVE'
                    })
                )

            ).toBe(true);
        });

        it('deve rejeitar revogado durante consulta de ativos', () => {

            expect(

                isSupportGrantPageResponse(

                    createPage({

                        content: [

                            createGrant({

                                status: 'REVOKED',

                                revokedAt:
                                    '2026-12-14T13:00:00Z'
                            })
                        ]
                    }),

                    createQuery({

                        status: 'ACTIVE'
                    })
                )

            ).toBe(false);
        });

        it('deve rejeitar resposta nula', () => {

            expect(

                isSupportGrantPageResponse(

                    null,

                    createQuery()
                )

            ).toBe(false);
        });
    });
});
