import {
    TestBed
} from '@angular/core/testing';

import {
    provideHttpClient
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    firstValueFrom
} from 'rxjs';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it
} from 'vitest';

import {
    environment
} from '../../../../environments/environment';

import {
    AUTHENTICATION_CONTEXT
} from '../../../core/auth/context/authentication-context';

import {
    PlatformAccessContext
} from '../models/access-context.model';

import {
    SupportGrant
} from '../models/support-grant.model';

import {
    SupportGrantPermissionCatalog
} from '../models/support-grant-permission.model';

import {
    CreateSupportGrantRequest
} from '../requests/support-grant.request';

import {
    SupportGrantPageResponse
} from '../responses/support-grant.response';

import {
    SupportGrantService
} from './support-grant.service';

describe('SupportGrantService', () => {

    let service: SupportGrantService;

    let http: HttpTestingController;

    const baseUrl =
        `${environment.apiUrl}/access/platform/support-grants`;

    const catalogUrl =
        `${baseUrl}/permissions`;

    const context: PlatformAccessContext = {

        authenticationContext: 'PLATFORM'
    };

    const userId =
        'abcdef12-1234-4321-abcd-abcdef123456';

    const tenantId =
        'abcdef12-1234-4321-abcd-abcdef123457';

    const grantId =
        'abcdef12-1234-4321-abcd-abcdef123458';

    const actorId =
        'abcdef12-1234-4321-abcd-abcdef123459';

    const otherId =
        'abcdef12-1234-4321-abcd-abcdef123460';

    const BOOKING_READ =
        'tenant.bookings.read';

    const SERVICE_READ =
        'tenant.services.read';

    const FINANCIAL_READ =
        'tenant.financial.read';

    const catalog: SupportGrantPermissionCatalog = [

        {
            code: BOOKING_READ,
            description: 'Consultar agendamentos'
        },

        {
            code: SERVICE_READ,
            description: 'Consultar serviços'
        }
    ];

    let grant: SupportGrant;

    let createRequest: CreateSupportGrantRequest;

    function invalidContext(
        authenticationContext: string
    ): PlatformAccessContext {

        return {

            authenticationContext

        } as unknown as PlatformAccessContext;
    }

    function createPage(
        overrides: Partial<SupportGrantPageResponse> = {}
    ): SupportGrantPageResponse {

        return {

            content: [grant],

            page: 0,

            size: 20,

            totalElements: 1,

            totalPages: 1,

            ...overrides
        };
    }

    function expectNoSupportRequests(): void {

        http.expectNone(

            request =>
                request.url.startsWith(baseUrl)
        );
    }

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(
            SupportGrantService
        );

        http = TestBed.inject(
            HttpTestingController
        );

        const now = Date.now();

        createRequest = {

            userId,

            tenantId,

            reason: 'Suporte técnico',

            expiresAt: new Date(
                now + 3600000
            ).toISOString(),

            permissionCodes: [

                BOOKING_READ,

                SERVICE_READ
            ]
        };

        grant = {

            id: grantId,

            userId,

            tenantId,

            grantedBy: actorId,

            reason: createRequest.reason,

            expiresAt: createRequest.expiresAt,

            revokedAt: null,

            createdAt: new Date(now).toISOString(),

            status: 'ACTIVE',

            permissionCodes: [

                BOOKING_READ,

                SERVICE_READ
            ]
        };
    });

    afterEach(() => {

        http.verify();
    });

    it('deve criar o serviço', () => {

        expect(service).toBeTruthy();
    });

    describe('findAllowedPermissions', () => {

        it('deve consultar catálogo com contexto PLATFORM', async () => {

            const result = firstValueFrom(

                service.findAllowedPermissions(context)
            );

            const request = http.expectOne(catalogUrl);

            expect(request.request.method).toBe('GET');

            expect(request.request.body).toBeNull();

            expect(

                request.request.context.get(
                    AUTHENTICATION_CONTEXT
                )

            ).toBe('PLATFORM');

            request.flush(catalog);

            await expect(result).resolves.toEqual(
                catalog
            );
        });

        it('deve ordenar o catálogo pelo código', async () => {

            const result = firstValueFrom(

                service.findAllowedPermissions(context)
            );

            http.expectOne(catalogUrl).flush([

                catalog[1],

                catalog[0]
            ]);

            await expect(result).resolves.toEqual(
                catalog
            );
        });

        it('deve retornar catálogo imutável', async () => {

            const result = firstValueFrom(

                service.findAllowedPermissions(context)
            );

            http.expectOne(catalogUrl).flush(catalog);

            const response = await result;

            expect(
                Object.isFrozen(response)
            ).toBe(true);

            expect(

                response.every(
                    permission => Object.isFrozen(permission)
                )

            ).toBe(true);
        });

        it('deve aceitar catálogo vazio', async () => {

            const result = firstValueFrom(

                service.findAllowedPermissions(context)
            );

            http.expectOne(catalogUrl).flush([]);

            await expect(result).resolves.toEqual([]);
        });

        it('deve aceitar permissões futuras', async () => {

            const futureCatalog = [{

                code: 'tenant.future.permission',

                description: 'Permissão futura'
            }];

            const result = firstValueFrom(

                service.findAllowedPermissions(context)
            );

            http.expectOne(catalogUrl).flush(
                futureCatalog
            );

            await expect(result).resolves.toEqual(
                futureCatalog
            );
        });

        it('deve aceitar catálogo com mais de 50 permissões', async () => {

            const largeCatalog = Array.from(

                { length: 51 },

                (_, index) => ({

                    code: `tenant.permission.${index}`,

                    description: `Permissão ${index}`
                })
            );

            const result = firstValueFrom(

                service.findAllowedPermissions(context)
            );

            http.expectOne(catalogUrl).flush(
                largeCatalog
            );

            expect(
                (await result).length
            ).toBe(51);
        });

        it.each([

            { name: 'objeto', body: {} },

            { name: 'nulo', body: null },

            {
                name: 'duplicado',

                body: [
                    catalog[0],
                    catalog[0]
                ]
            },

            {
                name: 'descrição ausente',

                body: [{
                    code: BOOKING_READ
                }]
            },

            {
                name: 'descrição vazia',

                body: [{
                    code: BOOKING_READ,
                    description: ' '
                }]
            },

            {
                name: 'escopo global',

                body: [{
                    code: 'platform.support.grant',
                    description: 'Permissão global'
                }]
            }

        ])('deve rejeitar catálogo $name', async ({ body }) => {

            const result = firstValueFrom(

                service.findAllowedPermissions(context)
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(catalogUrl).flush(body);

            await assertion;
        });

        it('deve rejeitar status HTTP inesperado', async () => {

            const result = firstValueFrom(

                service.findAllowedPermissions(context)
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(catalogUrl).flush(catalog, {

                status: 201,

                statusText: 'Created'
            });

            await assertion;
        });

        it.each([

            'TENANT',

            'CUSTOMER'

        ])('deve rejeitar contexto %s', async authenticationContext => {

            await expect(

                firstValueFrom(

                    service.findAllowedPermissions(

                        invalidContext(
                            authenticationContext
                        )
                    )
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it.each([

            401,

            403,

            500

        ])('deve propagar erro HTTP %s', async status => {

            const result = firstValueFrom(

                service.findAllowedPermissions(context)
            );

            const assertion = expect(result)
                .rejects.toMatchObject({ status });

            http.expectOne(catalogUrl).flush(null, {

                status,

                statusText: 'Request failed'
            });

            await assertion;

            expectNoSupportRequests();
        });

        it('deve consultar novamente sem reutilizar catálogo anterior', async () => {

            const first = firstValueFrom(

                service.findAllowedPermissions(context)
            );

            http.expectOne(catalogUrl).flush(catalog);

            await expect(first).resolves.toEqual(
                catalog
            );

            const second = firstValueFrom(

                service.findAllowedPermissions(context)
            );

            http.expectOne(catalogUrl).flush([
                catalog[0]
            ]);

            await expect(second).resolves.toEqual([
                catalog[0]
            ]);
        });
    });

    describe('findAll', () => {

        it('deve listar concessões paginadas', async () => {

            const page = createPage();

            const result = firstValueFrom(

                service.findAll(context, {

                    page: 0,

                    size: 20
                })
            );

            const request = http.expectOne(

                `${baseUrl}?page=0&size=20`
            );

            expect(request.request.method).toBe('GET');

            expect(

                request.request.context.get(
                    AUTHENTICATION_CONTEXT
                )

            ).toBe('PLATFORM');

            request.flush(page);

            await expect(result).resolves.toEqual(page);
        });

        it('deve enviar filtros informados', async () => {

            const result = firstValueFrom(

                service.findAll(context, {

                    page: 0,

                    size: 20,

                    userId: userId.toUpperCase(),

                    tenantId: tenantId.toUpperCase(),

                    status: 'ACTIVE'
                })
            );

            const request = http.expectOne(

                candidate => candidate.url === baseUrl
            );

            expect(
                request.request.params.get('userId')
            ).toBe(userId);

            expect(
                request.request.params.get('tenantId')
            ).toBe(tenantId);

            expect(
                request.request.params.get('status')
            ).toBe('ACTIVE');

            request.flush(createPage());

            await expect(result).resolves.toEqual(
                createPage()
            );
        });

        it('deve rejeitar paginação inválida', async () => {

            await expect(

                firstValueFrom(

                    service.findAll(context, {

                        page: -1,

                        size: 20
                    })
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it('deve rejeitar contexto TENANT', async () => {

            await expect(

                firstValueFrom(

                    service.findAll(

                        invalidContext('TENANT'),

                        {
                            page: 0,
                            size: 20
                        }
                    )
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it('deve rejeitar registros de outro estabelecimento', async () => {

            const result = firstValueFrom(

                service.findAll(context, {

                    page: 0,

                    size: 20,

                    tenantId
                })
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(

                candidate => candidate.url === baseUrl

            ).flush(

                createPage({

                    content: [{

                        ...grant,

                        tenantId: otherId
                    }]
                })
            );

            await assertion;
        });

        it('deve rejeitar registros de outro beneficiário', async () => {

            const result = firstValueFrom(

                service.findAll(context, {

                    page: 0,

                    size: 20,

                    userId
                })
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(

                candidate => candidate.url === baseUrl

            ).flush(

                createPage({

                    content: [{

                        ...grant,

                        userId: otherId
                    }]
                })
            );

            await assertion;
        });

        it('deve rejeitar concessão ativa sem permissões', async () => {

            const result = firstValueFrom(

                service.findAll(context, {

                    page: 0,

                    size: 20
                })
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(

                candidate => candidate.url === baseUrl

            ).flush(

                createPage({

                    content: [{

                        ...grant,

                        permissionCodes: []
                    }]
                })
            );

            await assertion;
        });

        it('deve aceitar histórico revogado sem permissões', async () => {

            const historicalGrant: SupportGrant = {

                ...grant,

                status: 'REVOKED',

                revokedAt: grant.createdAt,

                permissionCodes: []
            };

            const result = firstValueFrom(

                service.findAll(context, {

                    page: 0,

                    size: 20,

                    status: 'REVOKED'
                })
            );

            const page = createPage({

                content: [historicalGrant]
            });

            http.expectOne(

                candidate => candidate.url === baseUrl

            ).flush(page);

            await expect(result).resolves.toEqual(page);
        });

        it('deve aceitar página vazia', async () => {

            const result = firstValueFrom(

                service.findAll(context, {

                    page: 0,

                    size: 20
                })
            );

            const page = createPage({

                content: [],

                totalElements: 0,

                totalPages: 0
            });

            http.expectOne(

                candidate => candidate.url === baseUrl

            ).flush(page);

            await expect(result).resolves.toEqual(page);
        });

        it('deve retornar página e concessões imutáveis', async () => {

            const result = firstValueFrom(

                service.findAll(context, {

                    page: 0,

                    size: 20
                })
            );

            http.expectOne(

                candidate => candidate.url === baseUrl

            ).flush(createPage());

            const page = await result;

            expect(Object.isFrozen(page)).toBe(true);

            expect(
                Object.isFrozen(page.content)
            ).toBe(true);

            expect(
                Object.isFrozen(page.content[0])
            ).toBe(true);

            expect(

                Object.isFrozen(
                    page.content[0].permissionCodes
                )

            ).toBe(true);
        });
    });

    describe('findById', () => {

        it('deve consultar uma concessão específica', async () => {

            const result = firstValueFrom(

                service.findById(
                    context,
                    grantId
                )
            );

            const request = http.expectOne(

                `${baseUrl}/${grantId}`
            );

            expect(request.request.method).toBe('GET');

            expect(

                request.request.context.get(
                    AUTHENTICATION_CONTEXT
                )

            ).toBe('PLATFORM');

            request.flush(grant);

            await expect(result).resolves.toEqual(grant);
        });

        it('preserva a identidade autorizada da concessão sem perder precisão', async () => {
            const result = firstValueFrom(service.findById(context, grantId));
            const enriched = { ...grant, recordNumber: '9223372036854775807',
                userIdentity: { recordNumber: '2', name: 'Ana Oliveira' }, tenantIdentity: null };
            http.expectOne(`${baseUrl}/${grantId}`).flush(enriched);
            const actual = await result;
            expect(actual).toEqual(enriched);
            expect(Object.isFrozen(actual.userIdentity)).toBe(true);
        });

        it('deve normalizar identificador', async () => {

            const result = firstValueFrom(

                service.findById(

                    context,

                    grantId.toUpperCase()
                )
            );

            http.expectOne(

                `${baseUrl}/${grantId}`

            ).flush(grant);

            await expect(result).resolves.toEqual(grant);
        });

        it('deve rejeitar identificador divergente', async () => {

            const result = firstValueFrom(

                service.findById(
                    context,
                    grantId
                )
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(

                `${baseUrl}/${grantId}`

            ).flush({

                ...grant,

                id: otherId
            });

            await assertion;
        });

        it('deve rejeitar identificador inválido', async () => {

            await expect(

                firstValueFrom(

                    service.findById(

                        context,

                        '../invalid'
                    )
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it('deve rejeitar permissões duplicadas', async () => {

            const result = firstValueFrom(

                service.findById(
                    context,
                    grantId
                )
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(

                `${baseUrl}/${grantId}`

            ).flush({

                ...grant,

                permissionCodes: [

                    BOOKING_READ,

                    BOOKING_READ
                ]
            });

            await assertion;
        });

        it('deve preservar permissões históricas', async () => {

            const historicalGrant: SupportGrant = {

                ...grant,

                status: 'REVOKED',

                revokedAt: grant.createdAt,

                permissionCodes: [
                    FINANCIAL_READ
                ]
            };

            const result = firstValueFrom(

                service.findById(
                    context,
                    grantId
                )
            );

            http.expectOne(

                `${baseUrl}/${grantId}`

            ).flush(historicalGrant);

            await expect(result).resolves.toEqual(
                historicalGrant
            );
        });

        it('deve retornar concessão imutável', async () => {

            const result = firstValueFrom(

                service.findById(
                    context,
                    grantId
                )
            );

            http.expectOne(

                `${baseUrl}/${grantId}`

            ).flush(grant);

            const response = await result;

            expect(
                Object.isFrozen(response)
            ).toBe(true);

            expect(
                Object.isFrozen(response.permissionCodes)
            ).toBe(true);
        });

        it('deve rejeitar contexto CUSTOMER', async () => {

            await expect(

                firstValueFrom(

                    service.findById(

                        invalidContext('CUSTOMER'),

                        grantId
                    )
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });
    });

    describe('create', () => {

        it('deve criar concessão com contexto PLATFORM', async () => {

            const result = firstValueFrom(

                service.create(
                    context,
                    createRequest
                )
            );

            const request = http.expectOne(baseUrl);

            expect(request.request.method).toBe('POST');

            expect(request.request.body).toEqual(
                createRequest
            );

            expect(

                request.request.context.get(
                    AUTHENTICATION_CONTEXT
                )

            ).toBe('PLATFORM');

            request.flush(grant, {

                status: 201,

                statusText: 'Created'
            });

            await expect(result).resolves.toEqual(grant);
        });

        it('deve normalizar justificativa, UUIDs e permissões', async () => {

            const result = firstValueFrom(

                service.create(context, {

                    ...createRequest,

                    userId: userId.toUpperCase(),

                    tenantId: tenantId.toUpperCase(),

                    reason: '  Suporte técnico  ',

                    permissionCodes: [

                        SERVICE_READ,

                        BOOKING_READ
                    ]
                })
            );

            const request = http.expectOne(baseUrl);

            expect(request.request.body).toEqual(
                createRequest
            );

            expect(

                Object.isFrozen(
                    request.request.body.permissionCodes
                )

            ).toBe(true);

            request.flush(grant, {

                status: 201,

                statusText: 'Created'
            });

            await expect(result).resolves.toEqual(grant);
        });

        it('deve rejeitar justificativa vazia', async () => {

            await expect(

                firstValueFrom(

                    service.create(context, {

                        ...createRequest,

                        reason: '   '
                    })
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it('deve rejeitar expiração passada', async () => {

            await expect(

                firstValueFrom(

                    service.create(context, {

                        ...createRequest,

                        expiresAt: new Date(

                            Date.now() - 60000

                        ).toISOString()
                    })
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it('deve rejeitar duração superior a 24 horas', async () => {

            await expect(

                firstValueFrom(

                    service.create(context, {

                        ...createRequest,

                        expiresAt: new Date(

                            Date.now() + 25 * 3600000

                        ).toISOString()
                    })
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it.each([

            {
                name: 'vazia',

                codes: []
            },

            {
                name: 'duplicada',

                codes: [
                    BOOKING_READ,
                    BOOKING_READ
                ]
            },

            {
                name: 'escopo global',

                codes: [
                    'platform.support.grant'
                ]
            },

            {
                name: '51 permissões',

                codes: Array.from(

                    { length: 51 },

                    (_, index) =>
                        `tenant.permission.${index}`
                )
            }

        ])('deve rejeitar seleção $name', async ({ codes }) => {

            await expect(

                firstValueFrom(

                    service.create(context, {

                        ...createRequest,

                        permissionCodes: codes
                    })
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it('deve rejeitar permissões ausentes', async () => {

            const {

                permissionCodes,

                ...incompleteRequest

            } = createRequest;

            expect(
                permissionCodes.length
            ).toBeGreaterThan(0);

            await expect(

                firstValueFrom(

                    service.create(

                        context,

                        incompleteRequest as
                        CreateSupportGrantRequest
                    )
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it.each([

            'TENANT',

            'CUSTOMER'

        ])('deve rejeitar contexto %s', async authenticationContext => {

            await expect(

                firstValueFrom(

                    service.create(

                        invalidContext(
                            authenticationContext
                        ),

                        createRequest
                    )
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it.each([

            {
                name: 'beneficiário',

                overrides: {
                    userId: otherId
                }
            },

            {
                name: 'estabelecimento',

                overrides: {
                    tenantId: otherId
                }
            },

            {
                name: 'justificativa',

                overrides: {
                    reason: 'Outra justificativa'
                }
            },

            {
                name: 'permissões ampliadas',

                overrides: {

                    permissionCodes: [

                        BOOKING_READ,

                        SERVICE_READ,

                        FINANCIAL_READ
                    ]
                }
            },

            {
                name: 'permissões reduzidas',

                overrides: {

                    permissionCodes: [
                        BOOKING_READ
                    ]
                }
            },

            {
                name: 'permissões substituídas',

                overrides: {

                    permissionCodes: [

                        BOOKING_READ,

                        FINANCIAL_READ
                    ]
                }
            },

            {
                name: 'permissões vazias',

                overrides: {

                    permissionCodes: []
                }
            },

            {
                name: 'permissões duplicadas',

                overrides: {

                    permissionCodes: [

                        BOOKING_READ,

                        BOOKING_READ
                    ]
                }
            }

        ])('deve rejeitar resposta divergente: $name', async ({ overrides }) => {

            const result = firstValueFrom(

                service.create(
                    context,
                    createRequest
                )
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(baseUrl).flush({

                ...grant,

                ...overrides

            }, {

                status: 201,

                statusText: 'Created'
            });

            await assertion;

            expectNoSupportRequests();
        });

        it('deve rejeitar expiração divergente', async () => {

            const result = firstValueFrom(

                service.create(
                    context,
                    createRequest
                )
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(baseUrl).flush({

                ...grant,

                expiresAt: new Date(

                    Date.parse(grant.expiresAt) + 60000

                ).toISOString()

            }, {

                status: 201,

                statusText: 'Created'
            });

            await assertion;
        });

        it('deve aceitar permissões em ordem diferente', async () => {

            const response = {

                ...grant,

                permissionCodes: [

                    SERVICE_READ,

                    BOOKING_READ
                ]
            };

            const result = firstValueFrom(

                service.create(
                    context,
                    createRequest
                )
            );

            http.expectOne(baseUrl).flush(response, {

                status: 201,

                statusText: 'Created'
            });

            await expect(result).resolves.toEqual(response);
        });

        it('deve aceitar resposta expirada com permissões preservadas', async () => {

            const response = {

                ...grant,

                status: 'EXPIRED'
            };

            const result = firstValueFrom(

                service.create(
                    context,
                    createRequest
                )
            );

            http.expectOne(baseUrl).flush(response, {

                status: 201,

                statusText: 'Created'
            });

            await expect(result).resolves.toEqual(response);
        });

        it('deve rejeitar resposta revogada', async () => {

            const result = firstValueFrom(

                service.create(
                    context,
                    createRequest
                )
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(baseUrl).flush({

                ...grant,

                status: 'REVOKED',

                revokedAt: grant.createdAt

            }, {

                status: 201,

                statusText: 'Created'
            });

            await assertion;
        });

        it('deve rejeitar HTTP 200 na criação', async () => {

            const result = firstValueFrom(

                service.create(
                    context,
                    createRequest
                )
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(baseUrl).flush(grant);

            await assertion;
        });

        it('deve retornar concessão criada imutável', async () => {

            const result = firstValueFrom(

                service.create(
                    context,
                    createRequest
                )
            );

            http.expectOne(baseUrl).flush(grant, {

                status: 201,

                statusText: 'Created'
            });

            const response = await result;

            expect(
                Object.isFrozen(response)
            ).toBe(true);

            expect(
                Object.isFrozen(response.permissionCodes)
            ).toBe(true);
        });

        it.each([

            400,

            401,

            403,

            409,

            500,

            503

        ])('deve propagar HTTP %s sem repetir no serviço', async status => {

            const result = firstValueFrom(

                service.create(
                    context,
                    createRequest
                )
            );

            const assertion = expect(result)
                .rejects.toMatchObject({ status });

            http.expectOne(baseUrl).flush(null, {

                status,

                statusText: 'Request failed'
            });

            await assertion;

            expectNoSupportRequests();
        });

        it('deve propagar erro de rede sem repetir no serviço', async () => {

            const result = firstValueFrom(

                service.create(
                    context,
                    createRequest
                )
            );

            const assertion = expect(result)
                .rejects.toMatchObject({

                    status: 0
                });

            http.expectOne(baseUrl).error(

                new ProgressEvent('error')
            );

            await assertion;

            expectNoSupportRequests();
        });
    });

    describe('revoke', () => {

        const revokeUrl =
            `${baseUrl}/${grantId}/revoke`;

        it('deve revogar concessão', async () => {

            const result = firstValueFrom(

                service.revoke(
                    context,
                    grantId
                )
            );

            const request = http.expectOne(revokeUrl);

            expect(request.request.method).toBe('PATCH');

            expect(request.request.body).toBeNull();

            expect(

                request.request.context.get(
                    AUTHENTICATION_CONTEXT
                )

            ).toBe('PLATFORM');

            request.flush(null, {

                status: 204,

                statusText: 'No Content'
            });

            await expect(result).resolves.toBeUndefined();
        });

        it('deve normalizar identificador', async () => {

            const result = firstValueFrom(

                service.revoke(

                    context,

                    grantId.toUpperCase()
                )
            );

            http.expectOne(revokeUrl).flush(null, {

                status: 204,

                statusText: 'No Content'
            });

            await expect(result).resolves.toBeUndefined();
        });

        it('deve rejeitar identificador inválido', async () => {

            await expect(

                firstValueFrom(

                    service.revoke(

                        context,

                        '../invalid'
                    )
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it.each([

            'TENANT',

            'CUSTOMER'

        ])('deve rejeitar contexto %s', async authenticationContext => {

            await expect(

                firstValueFrom(

                    service.revoke(

                        invalidContext(
                            authenticationContext
                        ),

                        grantId
                    )
                )

            ).rejects.toBeInstanceOf(TypeError);

            expectNoSupportRequests();
        });

        it('deve rejeitar resposta inesperada', async () => {

            const result = firstValueFrom(

                service.revoke(
                    context,
                    grantId
                )
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(revokeUrl).flush({

                success: true
            });

            await assertion;
        });

        it('deve rejeitar HTTP 200 sem conteúdo', async () => {

            const result = firstValueFrom(

                service.revoke(
                    context,
                    grantId
                )
            );

            const assertion = expect(result)
                .rejects.toBeInstanceOf(TypeError);

            http.expectOne(revokeUrl).flush(null, {

                status: 200,

                statusText: 'OK'
            });

            await assertion;
        });

        it.each([

            401,

            403,

            404,

            409,

            500,

            503

        ])('deve propagar HTTP %s sem repetir no serviço', async status => {

            const result = firstValueFrom(

                service.revoke(
                    context,
                    grantId
                )
            );

            const assertion = expect(result)
                .rejects.toMatchObject({ status });

            http.expectOne(revokeUrl).flush(null, {

                status,

                statusText: 'Request failed'
            });

            await assertion;

            expectNoSupportRequests();
        });

        it('deve propagar erro de rede sem repetir no serviço', async () => {

            const result = firstValueFrom(

                service.revoke(
                    context,
                    grantId
                )
            );

            const assertion = expect(result)
                .rejects.toMatchObject({

                    status: 0
                });

            http.expectOne(revokeUrl).error(

                new ProgressEvent('error')
            );

            await assertion;

            expectNoSupportRequests();
        });
    });
});
