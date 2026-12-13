import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import { ReactiveFormsModule } from '@angular/forms';

import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router
} from '@angular/router';

import { HttpErrorResponse } from '@angular/common/http';

import {
  of,
  Subject,
  throwError
} from 'rxjs';

import { vi } from 'vitest';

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

describe('CustomerAccount', () => {

  let fixture: ComponentFixture<CustomerAccount>;
  let component: CustomerAccount;
  let router: Router;

  let routeAction: AccountAction;
  let routeToken: string;

  const password = 'SecurePassword123!';
  const email = 'cliente@example.invalid';
  const token = 'account-test-token';

  const accounts = {
    register: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerification: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn()
  };

  const genericSuccess =
    'Se a solicitação for elegível, enviaremos as instruções para o e-mail informado.';

  const genericError =
    'Não foi possível concluir a operação. Verifique os dados ou solicite um novo link.';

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

    router = TestBed.inject(Router);

    vi.spyOn(router, 'navigate')
      .mockResolvedValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function create(
    action: AccountAction = 'register',
    initialToken = ''
  ): CustomerAccount {

    routeAction = action;
    routeToken = initialToken;

    fixture = TestBed.createComponent(CustomerAccount);
    component = fixture.componentInstance;

    return component;
  }

  function fillValidForm(): void {

    component.form.setValue({
      fullName: 'Cliente Teste',
      email,
      password,
      confirmation: password,
      token
    });
  }

  function expectNoAccountCalls(): void {

    Object.values(accounts).forEach(mock => {
      expect(mock).not.toHaveBeenCalled();
    });
  }

  const scenarios = [

    {
      action: 'register',
      heading: 'Crie sua conta',
      email: true,
      password: true,
      token: false
    },

    {
      action: 'verify-email',
      heading: 'Confirme seu e-mail',
      email: false,
      password: true,
      token: true
    },

    {
      action: 'resend-verification',
      heading: 'Reenviar verificação',
      email: true,
      password: false,
      token: false
    },

    {
      action: 'forgot-password',
      heading: 'Recupere sua senha',
      email: true,
      password: false,
      token: false
    },

    {
      action: 'reset-password',
      heading: 'Defina sua nova senha',
      email: false,
      password: true,
      token: true
    }

  ] as const;

  for (const scenario of scenarios) {

    it(`should configure ${scenario.action} requirements`, () => {

      create(scenario.action);

      expect(component.action).toBe(scenario.action);
      expect(component.heading).toBe(scenario.heading);

      expect(component.requiresEmail).toBe(scenario.email);
      expect(component.requiresPassword).toBe(scenario.password);
      expect(component.requiresToken).toBe(scenario.token);

      expect(component.busy()).toBe(false);
      expect(component.success()).toBeNull();
      expect(component.error()).toBeNull();
    });

    it(`should render the correct ${scenario.action} fields`, () => {

      create(scenario.action);

      fixture.detectChanges();

      const element = fixture.nativeElement as HTMLElement;

      expect(element.querySelector('h2')?.textContent?.trim())
        .toBe(scenario.heading);

      expect(Boolean(element.querySelector('#fullName')))
        .toBe(scenario.action === 'register');

      expect(Boolean(element.querySelector('#email')))
        .toBe(scenario.email);

      expect(Boolean(element.querySelector('#password')))
        .toBe(scenario.password);

      expect(Boolean(element.querySelector('#confirmation')))
        .toBe(scenario.password);

      expect(Boolean(element.querySelector('#token')))
        .toBe(scenario.token);
    });

    it(`should reject an empty ${scenario.action} form`, () => {

      create(scenario.action);

      expect(component.form.invalid).toBe(true);

      component.submit();

      expect(component.form.touched).toBe(true);
      expectNoAccountCalls();
    });
  }

  it('should register customer using normalized name', () => {

    create('register');

    fillValidForm();

    component.form.controls.fullName.setValue(
      '  Cliente Teste  '
    );

    component.submit();

    expect(accounts.register)
      .toHaveBeenCalledExactlyOnceWith({
        fullName: 'Cliente Teste',
        email,
        password
      });

    expect(component.success()).toBe(genericSuccess);
    expect(component.busy()).toBe(false);
  });

  it('should verify email with token and password', () => {

    create('verify-email', token);

    fillValidForm();

    component.submit();

    expect(accounts.verifyEmail)
      .toHaveBeenCalledExactlyOnceWith({
        token,
        password
      });

    expect(component.success())
      .toBe('E-mail confirmado. Você já pode entrar.');
  });

  it('should resend email verification', () => {

    create('resend-verification');

    component.form.controls.email.setValue(email);

    component.submit();

    expect(accounts.resendVerification)
      .toHaveBeenCalledExactlyOnceWith({ email });

    expect(component.success()).toBe(genericSuccess);
  });

  it('should request password recovery', () => {

    create('forgot-password');

    component.form.controls.email.setValue(email);

    component.submit();

    expect(accounts.forgotPassword)
      .toHaveBeenCalledExactlyOnceWith({ email });

    expect(component.success()).toBe(genericSuccess);
  });

  it('should reset password using a normalized token', () => {

    create('reset-password');

    fillValidForm();

    component.form.controls.token.setValue(
      ` ${token} `
    );

    component.submit();

    expect(accounts.resetPassword)
      .toHaveBeenCalledExactlyOnceWith({
        token,
        password
      });

    expect(component.success())
      .toBe('Senha atualizada. Entre com sua nova senha.');
  });

  it('should reject invalid email addresses', () => {

    create('register');

    fillValidForm();

    component.form.controls.email.setValue('invalid-email');

    expect(
      component.form.controls.email.hasError('email')
    ).toBe(true);

    component.submit();

    expectNoAccountCalls();
  });

  it('should reject email exceeding maximum length', () => {

    create('forgot-password');

    component.form.controls.email.setValue(
      `${'a'.repeat(250)}@example.invalid`
    );

    expect(
      component.form.controls.email.hasError('maxlength')
    ).toBe(true);

    component.submit();

    expectNoAccountCalls();
  });

  it('should reject an empty registration name', () => {

    create('register');

    fillValidForm();

    component.form.controls.fullName.setValue('');

    expect(
      component.form.controls.fullName.hasError('required')
    ).toBe(true);

    component.submit();

    expectNoAccountCalls();
  });

  it('should reject names exceeding 150 characters', () => {

    create('register');

    fillValidForm();

    component.form.controls.fullName.setValue(
      'a'.repeat(151)
    );

    expect(
      component.form.controls.fullName.hasError('maxlength')
    ).toBe(true);

    component.submit();

    expectNoAccountCalls();
  });

  it('should reject passwords shorter than 12 code points', () => {

    create('register');

    fillValidForm();

    component.form.controls.password.setValue(
      'a'.repeat(11)
    );

    expect(
      component.form.controls.password.hasError('passwordPolicy')
    ).toBe(true);

    component.submit();

    expectNoAccountCalls();
  });

  it('should accept exactly 12 password code points', () => {

    create('register');

    component.form.controls.password.setValue(
      'a'.repeat(12)
    );

    expect(component.form.controls.password.valid)
      .toBe(true);
  });

  it('should reject passwords exceeding 72 UTF-8 bytes', () => {

    create('reset-password');

    component.form.controls.password.setValue(
      'a'.repeat(73)
    );

    expect(
      component.form.controls.password.hasError('passwordPolicy')
    ).toBe(true);
  });

  it('should accept exactly 72 UTF-8 bytes', () => {

    create('register');

    component.form.controls.password.setValue(
      'a'.repeat(72)
    );

    expect(component.form.controls.password.valid)
      .toBe(true);
  });

  it('should count Unicode code points instead of UTF-16 units', () => {

    create('register');

    component.form.controls.password.setValue(
      '😀'.repeat(11)
    );

    expect(
      component.form.controls.password.hasError('passwordPolicy')
    ).toBe(true);

    component.form.controls.password.setValue(
      '😀'.repeat(12)
    );

    expect(component.form.controls.password.valid)
      .toBe(true);
  });

  it('should enforce UTF-8 limits for multibyte passwords', () => {

    create('register');

    component.form.controls.password.setValue(
      '😀'.repeat(18)
    );

    expect(component.form.controls.password.valid)
      .toBe(true);

    component.form.controls.password.setValue(
      '😀'.repeat(19)
    );

    expect(
      component.form.controls.password.hasError('passwordPolicy')
    ).toBe(true);
  });

  it('should reject mismatched passwords', () => {

    create('register');

    fillValidForm();

    component.form.controls.confirmation.setValue(
      'AnotherPassword123!'
    );

    component.submit();

    expect(component.error())
      .toBe('As senhas não coincidem.');

    expectNoAccountCalls();
  });

  it('should reject tokens exceeding 512 characters', () => {

    create('verify-email');

    fillValidForm();

    component.form.controls.token.setValue(
      'a'.repeat(513)
    );

    expect(
      component.form.controls.token.hasError('maxlength')
    ).toBe(true);

    component.submit();

    expectNoAccountCalls();
  });

  for (const action of ['verify-email', 'reset-password'] as const) {

    it(`should remove ${action} token from browser URL`, () => {

      create(action, token);

      expect(component.form.controls.token.value).toBe(token);

      expect(router.navigate)
        .toHaveBeenCalledExactlyOnceWith(
          [],
          {
            relativeTo: TestBed.inject(ActivatedRoute),
            queryParams: {
              token: null
            },
            queryParamsHandling: 'merge',
            replaceUrl: true
          }
        );
    });
  }

  it('should not navigate when no token is present', () => {

    create('reset-password');

    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('should render sensitive token as a password input', () => {

    create('verify-email', token);

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    const input = element.querySelector<HTMLInputElement>('#token');

    expect(input?.type).toBe('password');
    expect(input?.autocomplete).toBe('off');
  });

  it('should prevent duplicate submissions while processing', () => {

    create('register');

    fillValidForm();

    const pending = new Subject<void>();

    accounts.register.mockReturnValue(pending);

    component.submit();
    component.submit();

    expect(component.busy()).toBe(true);

    expect(accounts.register).toHaveBeenCalledTimes(1);

    pending.next(undefined);
    pending.complete();

    expect(component.busy()).toBe(false);
    expect(component.success()).toBe(genericSuccess);
  });

  it('should disable submit button while processing', () => {

    create('register');

    fillValidForm();

    const pending = new Subject<void>();

    accounts.register.mockReturnValue(pending);

    component.submit();

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    const button = element.querySelector<HTMLButtonElement>(
      'button[type="submit"]'
    );

    expect(button?.disabled).toBe(true);

    pending.next(undefined);
    pending.complete();
  });

  it('should prevent repeated submission after success', () => {

    create('register');

    fillValidForm();

    component.submit();

    fillValidForm();

    component.submit();

    expect(accounts.register).toHaveBeenCalledTimes(1);
  });

  it('should clear all form values after successful operation', () => {

    create('reset-password');

    fillValidForm();

    component.submit();

    expect(component.form.getRawValue()).toEqual({
      fullName: '',
      email: '',
      password: '',
      confirmation: '',
      token: ''
    });
  });

  it('should display generic success without exposing account existence', () => {

    create('forgot-password');

    component.form.controls.email.setValue(email);

    component.submit();

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(
      element.querySelector('[role="status"]')?.textContent?.trim()
    ).toBe(genericSuccess);

    expect(element.querySelector('form')).toBeNull();
  });

  it('should display a generic error instead of backend details', () => {

    create('register');

    fillValidForm();

    accounts.register.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 400,
        error: {
          message: 'Internal sensitive backend detail'
        }
      }))
    );

    component.submit();

    expect(component.error()).toBe(genericError);
    expect(component.success()).toBeNull();
    expect(component.busy()).toBe(false);

    expect(component.form.controls.password.value).toBe('');
    expect(component.form.controls.confirmation.value).toBe('');

    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent)
      .not.toContain('Internal sensitive backend detail');

    expect(
      element.querySelector('[role="alert"]')?.textContent?.trim()
    ).toBe(genericError);
  });

  it('should handle rate limiting with a safe message', () => {

    create('forgot-password');

    component.form.controls.email.setValue(email);

    accounts.forgotPassword.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 429,
        statusText: 'Too Many Requests'
      }))
    );

    component.submit();

    expect(component.error())
      .toBe('Muitas tentativas. Aguarde e tente novamente.');

    expect(component.busy()).toBe(false);
  });

  it('should allow another submission after an error', () => {

    create('register');

    fillValidForm();

    accounts.register.mockReturnValueOnce(
      throwError(() => new Error('Temporary failure'))
    );

    component.submit();

    expect(component.error()).toBe(genericError);

    fillValidForm();

    component.submit();

    expect(accounts.register).toHaveBeenCalledTimes(2);
    expect(component.error()).toBeNull();
    expect(component.success()).toBe(genericSuccess);
  });

  it('should unsubscribe from pending operations on destruction', () => {

    create('register');

    fillValidForm();

    const pending = new Subject<void>();

    accounts.register.mockReturnValue(pending);

    component.submit();

    expect(pending.observed).toBe(true);
    expect(component.busy()).toBe(true);

    fixture.destroy();

    expect(pending.observed).toBe(false);
    expect(component.busy()).toBe(false);

    pending.next(undefined);

    expect(component.success()).toBeNull();
  });
});
