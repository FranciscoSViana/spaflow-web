import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import { of, Subject, throwError } from 'rxjs';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { RegistrationComponent } from './registration.component';

import {
    TenantRegistrationService
} from '../../services/tenant-registration.service';

import {
    TenantRegistrationResponse
} from '../../models/tenant-registration.model';

import {
    RegistrationAddress,
    RegistrationCompany
} from '../../models/registration-lookup.model';

import {
    RegistrationLookupService
} from '../../services/registration-lookup.service';

import {
    REGISTRATION_TERMS
} from '../../config/registration-terms.config';

const originalTerms = {
    ...REGISTRATION_TERMS
};

type RegistrationMode =
    | 'REGISTER'
    | 'VERIFY'
    | 'RESEND'
    | 'ACTIVATE';

describe('RegistrationComponent', () => {

    const registrationId = 'aa18ce6d-d4d6-4450-aa52-9313f2199420';

    const service = {

        availability:
            vi.fn<TenantRegistrationService['availability']>(),
        register: vi.fn<TenantRegistrationService['register']>(),

        verifyEmail:
            vi.fn<TenantRegistrationService['verifyEmail']>(),

        resendVerification:
            vi.fn<TenantRegistrationService['resendVerification']>(),

        activateOwner:
            vi.fn<TenantRegistrationService['activateOwner']>()
    };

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
        legalName: 'Empresa Teste LTDA',
        tradeName: 'Spa Teste',
        cnaeCode: '9602502',
        cadastralStatus: 'ATIVA',
        registeredAddress: {
            ...address,
            addressNumber: '100'
        }
    };

    const lookupService = {

        findAddress:
            vi.fn<RegistrationLookupService['findAddress']>(),

        findCompany:
            vi.fn<RegistrationLookupService['findCompany']>()
    };

    const location = {
        replaceState: vi.fn()
    };

    beforeEach(() => {

        vi.resetAllMocks();

        lookupService.findAddress.mockReturnValue(of(address));

        lookupService.findCompany.mockReturnValue(of(company));

        Object.assign(REGISTRATION_TERMS, {
            version: 'v1',
            termsUrl: 'https://example.com/terms',
            privacyUrl: 'https://example.com/privacy'
        });

        service.availability.mockReturnValue(
            of({
                open: true,
                termsVersion: 'v1'
            })
        );

        service.register.mockReturnValue(of({ registrationId }));

        service.verifyEmail.mockReturnValue(of(undefined));

        service.resendVerification.mockReturnValue(of(undefined));

        service.activateOwner.mockReturnValue(of(undefined));
    });

    afterEach(() => {
        Object.assign(REGISTRATION_TERMS, originalTerms);

        TestBed.resetTestingModule();

        vi.useRealTimers();
    });

    function create(
        mode: RegistrationMode = 'REGISTER',
        fragment: string | null = null
    ): RegistrationComponent {

        TestBed.configureTestingModule({
            providers: [
                FormBuilder,
                {
                    provide: TenantRegistrationService,
                    useValue: service
                },
                {
                    provide: RegistrationLookupService,
                    useValue: lookupService
                },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { mode },
                            fragment
                        }
                    }
                },
                {
                    provide: Location,
                    useValue: location
                }
            ]
        });

        const component = TestBed.runInInjectionContext(
            () => new RegistrationComponent()
        );

        component.ngOnInit();

        return component;
    }

    function fillRegistration(component: RegistrationComponent): void {

        component.registrationForm.patchValue({
            applicantType: 'INDIVIDUAL',
            establishmentName: 'Spa de Teste',
            requestedSlug: 'spa-de-teste',
            segment: 'SPA',
            ownerFullName: 'Test Owner',
            ownerEmail: 'OWNER@example.com',
            phone: '+55 11 99999-9999',
            commercialPhone: '',
            city: '  Sao Paulo  ',
            state: 'SP',
            description: '',
            termsAccepted: true
        });
    }

    it('should initialize registration with published terms', () => {

        const component = create();

        expect(component.mode).toBe('REGISTER');
        expect(component.hasPublishedTerms).toBe(true);
        expect(component.registrationAvailable).toBe(true);
        expect(location.replaceState).not.toHaveBeenCalled();
    });

    it('should block registration when backend is closed', () => {

        service.availability.mockReturnValue(
            of({
                open: false,
                termsVersion: 'v1'
            })
        );

        const component = create();

        fillRegistration(component);

        component.register();

        expect(component.registrationAvailable).toBe(false);

        expect(service.register).not.toHaveBeenCalled();
    });

    it('should block mismatched terms versions', () => {

        service.availability.mockReturnValue(
            of({
                open: true,
                termsVersion: 'v2'
            })
        );

        const component = create();

        expect(component.registrationAvailable).toBe(false);
    });

    it('should fail closed when availability cannot be loaded', () => {

        service.availability.mockReturnValue(
            throwError(
                () => new HttpErrorResponse({
                    status: 503
                })
            )
        );

        const component = create();

        expect(component.registrationAvailable).toBe(false);

        expect(component.registrationStatusFailed()).toBe(true);

        expect(component.registrationStatusLoading()).toBe(false);
    });

    it('should retry registration availability after failure', () => {

        service.availability.mockReturnValue(
            throwError(
                () => new HttpErrorResponse({
                    status: 503
                })
            )
        );

        const component = create();

        service.availability.mockReturnValue(
            of({
                open: true,
                termsVersion: 'v1'
            })
        );

        component.loadRegistrationAvailability();

        expect(component.registrationAvailable).toBe(true);

        expect(component.registrationStatusFailed()).toBe(false);
    });

    it('should not consult availability during verification', () => {

        create('VERIFY');

        expect(service.availability).not.toHaveBeenCalled();
    });

    it('should prevent concurrent availability requests', () => {

        const response = new Subject<{
            open: boolean;
            termsVersion: string;
        }>();

        service.availability.mockReturnValue(response);

        const component = create();

        component.loadRegistrationAvailability();

        expect(component.registrationStatusLoading()).toBe(true);

        expect(service.availability).toHaveBeenCalledTimes(1);

        response.next({
            open: true,
            termsVersion: 'v1'
        });

        response.complete();

        expect(component.registrationAvailable).toBe(true);

        expect(component.registrationStatusLoading()).toBe(false);
    });

    it('should recheck availability when registration returns 503', () => {

        const component = create();

        fillRegistration(component);

        service.availability.mockReturnValue(
            of({
                open: false,
                termsVersion: 'v1'
            })
        );

        service.register.mockReturnValue(
            throwError(
                () => new HttpErrorResponse({
                    status: 503
                })
            )
        );

        component.register();

        expect(component.registrationAvailable).toBe(false);

        expect(component.errorMessage()).not.toBe('');

        expect(service.availability).toHaveBeenCalledTimes(2);
    });

    it('should generate a normalized slug', () => {

        const component = create();

        component.registrationForm.controls.establishmentName
            .setValue('  Spa de \u00C1guas & Bem-estar!  ');

        component.generateSlug();

        expect(component.registrationForm.controls.requestedSlug.value)
            .toBe('spa-de-aguas-bem-estar');
    });

    it('should limit the generated slug length', () => {

        const component = create();

        component.registrationForm.controls.establishmentName
            .setValue('a'.repeat(150));

        component.generateSlug();

        expect(
            component.registrationForm.controls.requestedSlug.value.length
        ).toBe(100);
    });

    it('should reject an incomplete registration form', () => {

        const component = create();

        component.register();

        expect(component.errorMessage()).not.toBe('');
        expect(service.register).not.toHaveBeenCalled();
    });

    it('should require acceptance of terms', () => {

        const component = create();

        fillRegistration(component);

        component.registrationForm.controls.termsAccepted
            .setValue(false);

        component.register();

        expect(service.register).not.toHaveBeenCalled();
        expect(component.registrationForm.invalid).toBe(true);
    });

    it('should reject a whitespace-only establishment name', () => {

        const component = create();

        fillRegistration(component);

        component.registrationForm.controls.establishmentName
            .setValue('   ');

        component.register();

        expect(service.register).not.toHaveBeenCalled();
        expect(component.errorMessage()).not.toBe('');
    });

    it('should submit normalized data and complete registration', () => {

        const component = create();

        fillRegistration(component);

        component.register();

        expect(service.register).toHaveBeenCalledWith(
            expect.objectContaining({
                ownerEmail: 'owner@example.com',
                commercialPhone: null,
                city: 'Sao Paulo',
                description: null,
                timezone: 'America/Sao_Paulo',
                termsVersion: 'v1',
                termsAccepted: true
            }),
            expect.any(String)
        );

        expect(component.registrationId()).toBe(registrationId);
        expect(component.completed()).toBe(true);
        expect(component.loading()).toBe(false);
        expect(component.successMessage()).not.toBe('');

        component.register();

        expect(service.register).toHaveBeenCalledTimes(1);
    });

    it('should prevent concurrent registration requests', () => {

        const response = new Subject<TenantRegistrationResponse>();

        service.register.mockReturnValue(response);

        const component = create();

        fillRegistration(component);

        component.register();
        component.register();

        expect(component.loading()).toBe(true);
        expect(service.register).toHaveBeenCalledTimes(1);

        response.next({ registrationId });
        response.complete();

        expect(component.loading()).toBe(false);
        expect(component.completed()).toBe(true);
    });

    it('should reuse idempotency key when retrying unchanged data', () => {

        service.register.mockReturnValue(
            throwError(() => new HttpErrorResponse({ status: 503 }))
        );

        const component = create();

        fillRegistration(component);

        component.register();
        component.register();

        const firstKey = service.register.mock.calls[0][1];
        const secondKey = service.register.mock.calls[1][1];

        expect(secondKey).toBe(firstKey);

        component.registrationForm.controls.description
            .setValue('Updated description');

        component.register();

        expect(service.register.mock.calls[2][1]).not.toBe(firstKey);
    });

    it('should require applicant classification', () => {

        const component = create();

        fillRegistration(component);

        component.registrationForm.controls.applicantType
            .setValue('');

        component.register();

        expect(service.register).not.toHaveBeenCalled();

        expect(component.registrationForm.invalid).toBe(true);
    });

    it('should require identification for a legal entity', () => {

        const component = create();

        fillRegistration(component);

        component.registrationForm.controls.applicantType
            .setValue('LEGAL_ENTITY');

        component.register();

        expect(component.isLegalEntity()).toBe(true);

        expect(component.registrationForm.invalid).toBe(true);

        expect(service.register).not.toHaveBeenCalled();
    });

    it('should automatically find an address after debounce', () => {

        vi.useFakeTimers();

        const component = create();

        component.registrationForm.controls.postalCode
            .setValue('01001-000');

        expect(lookupService.findAddress).not.toHaveBeenCalled();

        expect(component.cepLoading()).toBe(true);

        vi.advanceTimersByTime(350);

        expect(lookupService.findAddress)
            .toHaveBeenCalledWith('01001000');

        expect(
            component.registrationForm.controls.city.value
        ).toBe('Sao Paulo');

        expect(
            component.registrationForm.controls.addressLine.value
        ).toBe('Praca da Se');

        expect(component.cepLoading()).toBe(false);
    });

    it('should not query an invalid CEP', () => {

        vi.useFakeTimers();

        const component = create();

        component.registrationForm.controls.postalCode
            .setValue('123');

        vi.advanceTimersByTime(350);

        component.lookupCep();

        expect(lookupService.findAddress).not.toHaveBeenCalled();

        expect(component.cepMessage()).not.toBe('');
    });

    it('should preserve manual address changes during a lookup', () => {

        const response = new Subject<RegistrationAddress>();

        lookupService.findAddress.mockReturnValue(response);

        const component = create();

        component.registrationForm.controls.postalCode
            .setValue('01001000');

        component.lookupCep();

        component.registrationForm.controls.addressLine
            .setValue('Endereco informado manualmente');

        component.registrationForm.controls.addressNumber
            .setValue('200');

        response.next(address);

        response.complete();

        expect(
            component.registrationForm.controls.addressLine.value
        ).toBe('Endereco informado manualmente');

        expect(
            component.registrationForm.controls.addressNumber.value
        ).toBe('200');

        expect(
            component.registrationForm.controls.city.value
        ).toBe('Sao Paulo');
    });

    it('should ignore obsolete CEP responses', () => {

        const first = new Subject<RegistrationAddress>();

        const second = new Subject<RegistrationAddress>();

        lookupService.findAddress
            .mockReturnValueOnce(first)
            .mockReturnValueOnce(second);

        const component = create();

        component.registrationForm.controls.postalCode
            .setValue('01001000');

        component.lookupCep();

        component.registrationForm.controls.postalCode
            .setValue('01310100');

        component.lookupCep();

        first.next(address);

        expect(
            component.registrationForm.controls.addressLine.value
        ).toBe('');

        second.next({
            ...address,
            postalCode: '01310100',
            addressLine: 'Avenida Paulista'
        });

        second.complete();

        expect(
            component.registrationForm.controls.addressLine.value
        ).toBe('Avenida Paulista');
    });

    it.each([400, 404, 429, 503])(
        'should allow manual entry after lookup failure %s',
        status => {

            lookupService.findAddress.mockReturnValue(
                throwError(() => new HttpErrorResponse({ status }))
            );

            const component = create();

            component.registrationForm.controls.postalCode
                .setValue('01001000');

            component.lookupCep();

            expect(component.cepLoading()).toBe(false);

            expect(component.cepMessage()).not.toBe('');

            component.registrationForm.controls.city
                .setValue('Sao Paulo');

            expect(
                component.registrationForm.controls.city.value
            ).toBe('Sao Paulo');
        }
    );

    it('should populate company details automatically', () => {

        vi.useFakeTimers();

        const component = create();

        component.registrationForm.controls.applicantType
            .setValue('LEGAL_ENTITY');

        component.registrationForm.controls.cnpj
            .setValue('11.222.333/0001-81');

        vi.advanceTimersByTime(350);

        expect(lookupService.findCompany)
            .toHaveBeenCalledWith('11222333000181');

        expect(
            component.registrationForm.controls.legalName.value
        ).toBe('Empresa Teste LTDA');

        expect(
            component.registrationForm.controls.tradeName.value
        ).toBe('Spa Teste');

        expect(
            component.registrationForm.controls.cnaeCode.value
        ).toBe('9602502');

        expect(
            component.registrationForm.controls.establishmentName.value
        ).toBe('Spa Teste');

        expect(
            component.registrationForm.controls.requestedSlug.value
        ).toBe('spa-teste');

        expect(component.companyStatus()).toBe('ATIVA');

        expect(component.companyLoading()).toBe(false);
    });

    it('should use company address only after explicit selection', () => {

        const component = create();

        component.registrationForm.controls.applicantType
            .setValue('LEGAL_ENTITY');

        component.registrationForm.controls.cnpj
            .setValue('11222333000181');

        component.lookupCompany();

        expect(
            component.registrationForm.controls.addressLine.value
        ).toBe('');

        component.useCompanyAddress();

        expect(
            component.registrationForm.controls.postalCode.value
        ).toBe('01001000');

        expect(
            component.registrationForm.controls.addressNumber.value
        ).toBe('100');

        expect(
            component.registrationForm.controls.city.value
        ).toBe('Sao Paulo');

        expect(lookupService.findAddress).not.toHaveBeenCalled();
    });

    it('should preserve manually entered company fields', () => {

        const response = new Subject<RegistrationCompany>();

        lookupService.findCompany.mockReturnValue(response);

        const component = create();

        component.registrationForm.controls.applicantType
            .setValue('LEGAL_ENTITY');

        component.registrationForm.controls.cnpj
            .setValue('11222333000181');

        component.lookupCompany();

        component.registrationForm.controls.legalName
            .setValue('Razao social manual');

        response.next(company);

        response.complete();

        expect(
            component.registrationForm.controls.legalName.value
        ).toBe('Razao social manual');
    });

    it('should cancel company lookup when switching to individual', () => {

        const response = new Subject<RegistrationCompany>();

        lookupService.findCompany.mockReturnValue(response);

        const component = create();

        component.registrationForm.controls.applicantType
            .setValue('LEGAL_ENTITY');

        component.registrationForm.controls.cnpj
            .setValue('11222333000181');

        component.lookupCompany();

        component.registrationForm.controls.applicantType
            .setValue('INDIVIDUAL');

        response.next(company);

        expect(component.isLegalEntity()).toBe(false);

        expect(component.companyLoading()).toBe(false);

        expect(component.companyAddress()).toBeNull();

        expect(
            component.registrationForm.controls.cnpj.value
        ).toBe('');

        expect(
            component.registrationForm.controls.legalName.value
        ).toBe('');
    });

    it('should submit individual data with normalized phone', () => {

        const component = create();

        fillRegistration(component);

        component.register();

        expect(service.register).toHaveBeenCalledWith(

            expect.objectContaining({

                phone: '+5511999999999',

                applicant: {

                    type: 'INDIVIDUAL',

                    cnpj: null,

                    legalName: null,

                    tradeName: null,

                    cnaeCode: null
                }
            }),

            expect.any(String)
        );
    });

    it('should submit legal entity identification and address', () => {

        const component = create();

        fillRegistration(component);

        component.registrationForm.controls.applicantType
            .setValue('LEGAL_ENTITY');

        component.registrationForm.controls.cnpj
            .setValue('11.222.333/0001-81');

        component.lookupCompany();

        component.useCompanyAddress();

        component.register();

        expect(service.register).toHaveBeenCalledWith(

            expect.objectContaining({

                postalCode: '01001000',

                addressNumber: '100',

                applicant: {

                    type: 'LEGAL_ENTITY',

                    cnpj: '11222333000181',

                    legalName: 'Empresa Teste LTDA',

                    tradeName: 'Spa Teste',

                    cnaeCode: '9602502'
                }
            }),

            expect.any(String)
        );
    });

    it('should submit valid company data even when provider is unavailable', () => {

        lookupService.findCompany.mockReturnValue(
            throwError(() => new HttpErrorResponse({ status: 503 }))
        );

        const component = create();

        fillRegistration(component);

        component.registrationForm.patchValue({

            applicantType: 'LEGAL_ENTITY',

            cnpj: '11222333000181',

            legalName: 'Empresa informada manualmente'
        });

        component.lookupCompany();

        component.register();

        expect(service.register).toHaveBeenCalled();

        expect(component.completed()).toBe(true);
    });

    it('should block submission while lookup is pending', () => {

        const response = new Subject<RegistrationAddress>();

        lookupService.findAddress.mockReturnValue(response);

        const component = create();

        fillRegistration(component);

        component.registrationForm.controls.postalCode
            .setValue('01001000');

        component.lookupCep();

        component.register();

        expect(service.register).not.toHaveBeenCalled();

        response.next(address);

        response.complete();

        component.register();

        expect(service.register).toHaveBeenCalledTimes(1);
    });

    it('should extract and remove verification token from address', () => {

        const component = create('VERIFY', 'token=test-token');

        expect(component.hasToken()).toBe(true);

        expect(location.replaceState).toHaveBeenCalledWith(
            '/cadastro/confirmacao'
        );

        component.verifyEmail();

        expect(service.verifyEmail).toHaveBeenCalledWith({
            token: 'test-token'
        });

        expect(component.hasToken()).toBe(false);
        expect(component.completed()).toBe(true);
    });

    it('should reject verification without token', () => {

        const component = create('VERIFY');

        component.verifyEmail();

        expect(component.hasToken()).toBe(false);
        expect(service.verifyEmail).not.toHaveBeenCalled();
    });

    it('should reject oversized verification token', () => {

        const component = create(
            'VERIFY',
            `token=${'a'.repeat(513)}`
        );

        expect(component.hasToken()).toBe(false);
    });

    it.each([400, 422, 409, 429, 500])(
        'should handle verification HTTP status %s',
        status => {

            service.verifyEmail.mockReturnValue(
                throwError(() => new HttpErrorResponse({ status }))
            );

            const component = create(
                'VERIFY',
                'token=test-token'
            );

            component.verifyEmail();

            expect(component.completed()).toBe(false);
            expect(component.loading()).toBe(false);
            expect(component.errorMessage()).not.toBe('');
        }
    );

    it('should reject an invalid resend request', () => {

        const component = create('RESEND');

        component.resendVerification();

        expect(service.resendVerification).not.toHaveBeenCalled();
        expect(component.errorMessage()).not.toBe('');
    });

    it('should resend verification using normalized email', () => {

        const component = create('RESEND');

        component.resendForm.setValue({
            registrationId,
            ownerEmail: 'OWNER@example.com'
        });

        component.resendVerification();

        expect(service.resendVerification).toHaveBeenCalledWith({
            registrationId,
            ownerEmail: 'owner@example.com'
        });

        expect(component.completed()).toBe(true);
    });

    it('should reject activation without a valid registration ID', () => {

        const component = create(
            'ACTIVATE',
            'token=test-token&registrationId=invalid'
        );

        expect(component.hasToken()).toBe(false);
        expect(location.replaceState).toHaveBeenCalledWith(
            '/cadastro/ativacao'
        );

        component.activateOwner();

        expect(service.activateOwner).not.toHaveBeenCalled();
    });

    it('should reject mismatched passwords', () => {

        const component = create(
            'ACTIVATE',
            `token=test-token&registrationId=${registrationId}`
        );

        component.activationForm.setValue({
            password: 'TestPassword123!',
            confirmPassword: 'DifferentPassword123!'
        });

        component.activateOwner();

        expect(service.activateOwner).not.toHaveBeenCalled();
        expect(component.errorMessage()).not.toBe('');
    });

    it('should enforce password byte limit', () => {

        const component = create(
            'ACTIVATE',
            `token=test-token&registrationId=${registrationId}`
        );

        const password = '\u00E9'.repeat(40);

        component.activationForm.setValue({
            password,
            confirmPassword: password
        });

        component.activateOwner();

        expect(service.activateOwner).not.toHaveBeenCalled();
    });

    it('should activate owner and clear sensitive form data', () => {

        const component = create(
            'ACTIVATE',
            `token=test-token&registrationId=${registrationId}`
        );

        component.activationForm.setValue({
            password: 'TestPassword123!',
            confirmPassword: 'TestPassword123!'
        });

        component.activateOwner();

        expect(service.activateOwner).toHaveBeenCalledWith({
            registrationId,
            token: 'test-token',
            password: 'TestPassword123!'
        });

        expect(component.completed()).toBe(true);
        expect(component.hasToken()).toBe(false);
        expect(component.activationForm.controls.password.value).toBe('');
    });

    it('should clear password after failed activation', () => {

        service.activateOwner.mockReturnValue(
            throwError(() => new HttpErrorResponse({ status: 400 }))
        );

        const component = create(
            'ACTIVATE',
            `token=test-token&registrationId=${registrationId}`
        );

        component.activationForm.setValue({
            password: 'TestPassword123!',
            confirmPassword: 'TestPassword123!'
        });

        component.activateOwner();

        expect(component.completed()).toBe(false);
        expect(component.errorMessage()).not.toBe('');
        expect(component.activationForm.controls.password.value).toBe('');
    });
});
