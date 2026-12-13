import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    ReactiveFormsModule
} from '@angular/forms';

import {
    ActivatedRoute,
    convertToParamMap,
    provideRouter,
    Router
} from '@angular/router';

import { of } from 'rxjs';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { CustomerAccount } from './customer-account';

import {
    CustomerAccountService
} from '../../../core/auth/services/customer-account';

type AccountAction =
    | 'register'
    | 'verify-email'
    | 'resend-verification'
    | 'forgot-password'
    | 'reset-password';

describe('CustomerAccount - Security Hardening', () => {

    let fixture: ComponentFixture<CustomerAccount>;
    let component: CustomerAccount;

    let routeAction: AccountAction;
    let routeToken: string;

    const password = 'SecurePassword123!';
    const email = 'cliente@example.test';

    const accounts = {
        register: vi.fn(),
        verifyEmail: vi.fn(),
        resendVerification: vi.fn(),
        forgotPassword: vi.fn(),
        resetPassword: vi.fn()
    };

    beforeEach(async () => {

        routeAction = 'register';
        routeToken = '';

        Object.values(accounts).forEach(mock => {
            mock.mockReset();
            mock.mockReturnValue(of(undefined));
        });

        await TestBed.configureTestingModule({

            declarations: [
                CustomerAccount
            ],

            imports: [
                ReactiveFormsModule
            ],

            providers: [

                provideRouter([]),

                {
                    provide: ActivatedRoute,

                    useValue: {

                        get snapshot() {

                            return {
                                data: {
                                    action: routeAction
                                },

                                queryParamMap: convertToParamMap(
                                    routeToken
                                        ? { token: routeToken }
                                        : {}
                                )
                            };
                        }
                    }
                },

                {
                    provide: CustomerAccountService,
                    useValue: accounts
                }
            ]

        }).compileComponents();

        const router = TestBed.inject(Router);

        vi.spyOn(router, 'navigate')
            .mockResolvedValue(true);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    function create(
        action: AccountAction,
        token = ''
    ): void {

        routeAction = action;
        routeToken = token;

        fixture = TestBed.createComponent(
            CustomerAccount
        );

        component = fixture.componentInstance;
    }

    function fillValidForm(): void {

        component.form.setValue({
            fullName: 'Cliente Teste',
            email,
            password,
            confirmation: password,
            token: 'account-test-token'
        });
    }

    function expectNoAccountCalls(): void {

        Object.values(accounts).forEach(mock => {

            expect(mock).not.toHaveBeenCalled();
        });
    }

    const blankValues = [
        ' ',
        '     ',
        '\t',
        '\r\n',
        ' \t\r\n ',
        '\u00A0',
        '\u2003'
    ];

    describe('Cadastro de cliente', () => {

        it.each(blankValues)(
            'deve rejeitar nome em branco: %j',
            value => {

                create('register');

                fillValidForm();

                component.form.controls.fullName
                    .setValue(value);

                expect(
                    component.form.controls.fullName
                        .hasError('required')
                ).toBe(true);

                expect(component.form.invalid).toBe(true);

                component.submit();

                expectNoAccountCalls();

                expect(component.busy()).toBe(false);

                expect(component.success()).toBeNull();
            }
        );

        it('deve aceitar nome valido com espacos externos', () => {

            create('register');

            fillValidForm();

            component.form.controls.fullName
                .setValue('  Cliente Teste  ');

            expect(component.form.valid).toBe(true);

            component.submit();

            expect(accounts.register)
                .toHaveBeenCalledExactlyOnceWith({
                    fullName: 'Cliente Teste',
                    email,
                    password
                });
        });

        it('deve preservar os espacos existentes na senha', () => {

            create('register');

            fillValidForm();

            const originalPassword =
                '  SecurePassword123!  ';

            component.form.controls.password
                .setValue(originalPassword);

            component.form.controls.confirmation
                .setValue(originalPassword);

            component.submit();

            expect(accounts.register)
                .toHaveBeenCalledExactlyOnceWith({
                    fullName: 'Cliente Teste',
                    email,
                    password: originalPassword
                });
        });
    });

    describe.each([
        'verify-email',
        'reset-password'
    ] as const)(
        'Operacao %s',
        action => {

            it.each(blankValues)(
                'deve rejeitar token em branco: %j',
                value => {

                    create(action);

                    fillValidForm();

                    component.form.controls.token
                        .setValue(value);

                    expect(
                        component.form.controls.token
                            .hasError('required')
                    ).toBe(true);

                    expect(component.form.invalid)
                        .toBe(true);

                    component.submit();

                    expectNoAccountCalls();

                    expect(component.success()).toBeNull();

                    expect(component.busy()).toBe(false);
                }
            );

            it('deve rejeitar token em branco recebido pela URL', () => {

                create(action, '   ');

                component.form.controls.password
                    .setValue(password);

                component.form.controls.confirmation
                    .setValue(password);

                expect(
                    component.form.controls.token.invalid
                ).toBe(true);

                component.submit();

                expectNoAccountCalls();
            });

            it('deve aceitar token valido com espacos externos', () => {

                create(action);

                fillValidForm();

                component.form.controls.token
                    .setValue('  account-test-token  ');

                expect(component.form.valid).toBe(true);

                component.submit();

                const expected = {
                    token: 'account-test-token',
                    password
                };

                if (action === 'verify-email') {

                    expect(accounts.verifyEmail)
                        .toHaveBeenCalledExactlyOnceWith(
                            expected
                        );

                    expect(accounts.resetPassword)
                        .not.toHaveBeenCalled();

                } else {

                    expect(accounts.resetPassword)
                        .toHaveBeenCalledExactlyOnceWith(
                            expected
                        );

                    expect(accounts.verifyEmail)
                        .not.toHaveBeenCalled();
                }
            });
        }
    );
});
