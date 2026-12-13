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
    CreateSupportGrantRequest
} from '../requests/support-grant.request';

import {
    SupportGrantService
} from './support-grant.service';

describe('SupportGrantService', () => {

    let service: SupportGrantService;

    let http: HttpTestingController;

    const baseUrl =
        `${environment.apiUrl}/access/platform/support-grants`;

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

    let grant: SupportGrant;

    let createRequest: CreateSupportGrantRequest;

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

        createRequest = {

            userId,

            tenantId,

            reason: 'Suporte técnico',

            expiresAt: new Date(
                Date.now() + 3600000
            ).toISOString()
        };

        grant = {

            id: grantId,

            userId,

            tenantId,

            grantedBy: actorId,

            reason: createRequest.reason,

            expiresAt: createRequest.expiresAt,

            revokedAt: null,

            createdAt: new Date().toISOString(),

            status: 'ACTIVE'
        };
    });

    afterEach(() => {

        http.verify();
    });

    it('deve criar o serviço', () => {

        expect(service).toBeTruthy();
    });

    it('deve listar concessões paginadas', () => {

        const result = {

            content: [grant],

            page: 0,

            size: 20,

            totalElements: 1,

            totalPages: 1
        };

        service.findAll(context, {

            page: 0,

            size: 20

        }).subscribe(response => {

            expect(response).toEqual(result);
        });

        const request = http.expectOne(

            `${baseUrl}?page=0&size=20`
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('PLATFORM');

        request.flush(result);
    });

    it('deve enviar os filtros informados', () => {

        service.findAll(context, {

            page: 0,

            size: 20,

            userId,

            tenantId,

            status: 'ACTIVE'

        }).subscribe();

        const request = http.expectOne(

            candidate =>
                candidate.url === baseUrl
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

        request.flush({

            content: [grant],

            page: 0,

            size: 20,

            totalElements: 1,

            totalPages: 1
        });
    });

    it('deve rejeitar paginação inválida', () => {

        service.findAll(context, {

            page: -1,

            size: 20

        }).subscribe({

            next: () => {

                throw new Error(
                    'Resposta inesperada.'
                );
            },

            error: error => {

                expect(error).toBeInstanceOf(
                    TypeError
                );
            }
        });

        http.expectNone(baseUrl);
    });

    it('deve rejeitar contexto TENANT', () => {

        const invalidContext = {

            authenticationContext: 'TENANT'

        } as unknown as PlatformAccessContext;

        service.findAll(invalidContext, {

            page: 0,

            size: 20

        }).subscribe({

            error: error => {

                expect(error).toBeInstanceOf(
                    TypeError
                );
            }
        });

        http.expectNone(baseUrl);
    });

    it('deve rejeitar contexto CUSTOMER', () => {

        const invalidContext = {

            authenticationContext: 'CUSTOMER'

        } as unknown as PlatformAccessContext;

        service.create(

            invalidContext,

            createRequest

        ).subscribe({

            error: error => {

                expect(error).toBeInstanceOf(
                    TypeError
                );
            }
        });

        http.expectNone(baseUrl);
    });

    it('deve rejeitar registros de outro estabelecimento', () => {

        service.findAll(context, {

            page: 0,

            size: 20,

            tenantId

        }).subscribe({

            error: error => {

                expect(error).toBeInstanceOf(
                    TypeError
                );
            }
        });

        http.expectOne(

            candidate =>
                candidate.url === baseUrl

        ).flush({

            content: [

                {
                    ...grant,

                    tenantId: otherId
                }
            ],

            page: 0,

            size: 20,

            totalElements: 1,

            totalPages: 1
        });
    });

    it('deve consultar uma concessão específica', () => {

        service.findById(

            context,

            grantId

        ).subscribe(response => {

            expect(response).toEqual(grant);
        });

        const request = http.expectOne(

            `${baseUrl}/${grantId}`
        );

        expect(request.request.method).toBe('GET');

        request.flush(grant);
    });

    it('deve rejeitar resposta com identificador divergente', () => {

        service.findById(

            context,

            grantId

        ).subscribe({

            error: error => {

                expect(error).toBeInstanceOf(
                    TypeError
                );
            }
        });

        http.expectOne(

            `${baseUrl}/${grantId}`

        ).flush({

            ...grant,

            id: otherId
        });
    });

    it('deve rejeitar identificador inválido', () => {

        service.findById(

            context,

            '../invalid'

        ).subscribe({

            error: error => {

                expect(error).toBeInstanceOf(
                    TypeError
                );
            }
        });

        http.expectNone(

            candidate =>
                candidate.url.startsWith(baseUrl)
        );
    });

    it('deve criar concessão com contexto PLATFORM', () => {

        service.create(

            context,

            createRequest

        ).subscribe(response => {

            expect(response).toEqual(grant);
        });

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
    });

    it('deve normalizar a justificativa', () => {

        service.create(context, {

            ...createRequest,

            reason: '  Suporte técnico  '

        }).subscribe();

        const request = http.expectOne(baseUrl);

        expect(
            request.request.body.reason
        ).toBe('Suporte técnico');

        request.flush(grant, {

            status: 201,

            statusText: 'Created'
        });
    });

    it('deve rejeitar justificativa vazia', () => {

        service.create(context, {

            ...createRequest,

            reason: '   '

        }).subscribe({

            error: error => {

                expect(error).toBeInstanceOf(
                    TypeError
                );
            }
        });

        http.expectNone(baseUrl);
    });

    it('deve rejeitar expiração passada', () => {

        service.create(context, {

            ...createRequest,

            expiresAt: new Date(
                Date.now() - 60000
            ).toISOString()

        }).subscribe({

            error: error => {

                expect(error).toBeInstanceOf(
                    TypeError
                );
            }
        });

        http.expectNone(baseUrl);
    });

    it('deve rejeitar criação com status HTTP incorreto', () => {

        service.create(

            context,

            createRequest

        ).subscribe({

            error: error => {

                expect(error).toBeInstanceOf(
                    TypeError
                );
            }
        });

        http.expectOne(baseUrl).flush(grant);
    });

    it('deve rejeitar criação com beneficiário divergente', () => {

        service.create(

            context,

            createRequest

        ).subscribe({

            error: error => {

                expect(error).toBeInstanceOf(
                    TypeError
                );
            }
        });

        http.expectOne(baseUrl).flush({

            ...grant,

            userId: otherId

        }, {

            status: 201,

            statusText: 'Created'
        });
    });

    it('deve revogar concessão', () => {

        service.revoke(

            context,

            grantId

        ).subscribe(response => {

            expect(response).toBeUndefined();
        });

        const request = http.expectOne(

            `${baseUrl}/${grantId}/revoke`
        );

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
    });

    it('deve rejeitar revogação com resposta inesperada', () => {

        service.revoke(

            context,

            grantId

        ).subscribe({

            error: error => {

                expect(error).toBeInstanceOf(
                    TypeError
                );
            }
        });

        http.expectOne(

            `${baseUrl}/${grantId}/revoke`

        ).flush({

            success: true
        });
    });

    it('deve propagar conflito sem repetir a criação', () => {

        service.create(

            context,

            createRequest

        ).subscribe({

            error: error => {

                expect(error.status).toBe(409);
            }
        });

        http.expectOne(baseUrl).flush(null, {

            status: 409,

            statusText: 'Conflict'
        });

        http.expectNone(baseUrl);
    });

    it('deve propagar erro de servidor sem repetir a revogação', () => {

        service.revoke(

            context,

            grantId

        ).subscribe({

            error: error => {

                expect(error.status).toBe(500);
            }
        });

        const url =
            `${baseUrl}/${grantId}/revoke`;

        http.expectOne(url).flush(null, {

            status: 500,

            statusText: 'Internal Server Error'
        });

        http.expectNone(url);
    });
});
