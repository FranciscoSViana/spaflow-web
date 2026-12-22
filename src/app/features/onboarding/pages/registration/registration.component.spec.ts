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
        register: vi.fn<TenantRegistrationService['register']>(),

        verifyEmail:
            vi.fn<TenantRegistrationService['verifyEmail']>(),

        resendVerification:
            vi.fn<TenantRegistrationService['resendVerification']>(),

        activateOwner:
            vi.fn<TenantRegistrationService['activateOwner']>()
    };

    const location = {
        replaceState: vi.fn()
    };

    beforeEach(() => {

        vi.resetAllMocks();

        Object.assign(REGISTRATION_TERMS, {
            version: 'v1',
            termsUrl: 'https://example.com/terms',
            privacyUrl: 'https://example.com/privacy'
        });

        service.register.mockReturnValue(of({ registrationId }));

        service.verifyEmail.mockReturnValue(of(undefined));

        service.resendVerification.mockReturnValue(of(undefined));

        service.activateOwner.mockReturnValue(of(undefined));
    });

    afterEach(() => {
        Object.assign(REGISTRATION_TERMS, originalTerms);

        TestBed.resetTestingModule();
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
