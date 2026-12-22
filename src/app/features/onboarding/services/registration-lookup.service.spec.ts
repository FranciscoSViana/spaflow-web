import {
    TestBed
} from '@angular/core/testing';

import {
    HttpClient,
    HttpContext,
    provideHttpClient,
    withInterceptors
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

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
    authInterceptor,
    resolveApiContext,
    resolveRequestContext
} from '../../../core/auth/interceptors/auth-interceptor';

import {
    RegistrationLookupService
} from './registration-lookup.service';

import {
    RegistrationAddress,
    RegistrationCompany
} from '../models/registration-lookup.model';

describe('RegistrationLookupService', () => {

    let service: RegistrationLookupService;

    let http: HttpTestingController;

    let client: HttpClient;

    const baseUrl =
        `${environment.apiUrl}/onboarding/lookups`;

    const address: RegistrationAddress = {

        postalCode: '01001000',

        addressLine: 'Praca da Se',

        addressNumber: null,

        addressComplement: null,

        neighborhood: 'Se',

        city: 'Sao Paulo',

        state: 'SP'
    };

    const company: RegistrationCompany = {

        cnpj: '11222333000181',

        legalName: 'Empresa de Teste LTDA',

        tradeName: 'Spa de Teste',

        cnaeCode: '9602502',

        cadastralStatus: 'ATIVA',

        registeredAddress: {
            ...address,
            addressNumber: '100'
        }
    };

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(
                    withInterceptors([authInterceptor])
                ),

                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(
            RegistrationLookupService
        );

        http = TestBed.inject(
            HttpTestingController
        );

        client = TestBed.inject(HttpClient);
    });

    afterEach(() => {

        http.verify();
    });

    it('should load an address using normalized CEP', () => {

        service.findAddress('01001-000')
            .subscribe(response => {

                expect(response).toEqual(address);
            });

        const request = http.expectOne(
            `${baseUrl}/cep/01001000`
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.headers.has('Authorization')
        ).toBe(false);

        expect(
            request.request.context.get(AUTHENTICATION_CONTEXT)
        ).toBeNull();

        request.flush(address);
    });

    it('should load a company using normalized CNPJ', () => {

        service.findCompany('11.222.333/0001-81')
            .subscribe(response => {

                expect(response).toEqual(company);
            });

        const request = http.expectOne(
            `${baseUrl}/cnpj/11222333000181`
        );

        expect(request.request.method).toBe('GET');

        expect(
            request.request.headers.has('Authorization')
        ).toBe(false);

        request.flush(company);
    });

    it('should preserve alphanumeric CNPJ', () => {

        service.findCompany('12.abc.345/01de-35')
            .subscribe({

                error: error => expect(error.status).toBe(404)
            });

        const request = http.expectOne(
            `${baseUrl}/cnpj/12ABC34501DE35`
        );

        request.flush(null, {

            status: 404,

            statusText: 'Not Found'
        });
    });

    it('should propagate provider unavailability', () => {

        service.findAddress('01001000')
            .subscribe({

                error: error => expect(error.status).toBe(503)
            });

        const request = http.expectOne(
            `${baseUrl}/cep/01001000`
        );

        request.flush(null, {

            status: 503,

            statusText: 'Service Unavailable'
        });
    });

    it('should propagate rate limit errors', () => {

        service.findCompany('11222333000181')
            .subscribe({

                error: error => expect(error.status).toBe(429)
            });

        const request = http.expectOne(
            `${baseUrl}/cnpj/11222333000181`
        );

        request.flush(null, {

            status: 429,

            statusText: 'Too Many Requests'
        });
    });

    it.each([
        'cep/01001000',
        'cnpj/11222333000181',
        'cnpj/12ABC34501DE35'
    ])(
        'should classify lookup destination %s as anonymous',
        path => {

            const url = `${baseUrl}/${path}`;

            expect(resolveApiContext(url)).toBeNull();

            expect(
                resolveRequestContext(url, null)
            ).toBeNull();

            expect(
                resolveRequestContext(url, 'PLATFORM')
            ).toBeNull();

            expect(
                resolveRequestContext(url, 'TENANT')
            ).toBeNull();
        }
    );

    it('should reject a platform authentication context for public lookup', () => {

        const url = `${baseUrl}/cep/01001000`;

        let receivedStatus = 0;

        client.get(url, {

            context: new HttpContext()
                .set(AUTHENTICATION_CONTEXT, 'PLATFORM')

        }).subscribe({

            error: error => {

                receivedStatus = error.status;
            }
        });

        expect(receivedStatus).toBe(400);

        http.expectNone(url);
    });
});
