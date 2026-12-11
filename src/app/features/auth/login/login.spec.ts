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
  provideRouter
} from '@angular/router';

import { of } from 'rxjs';

import { vi } from 'vitest';

import { Login } from './login';

import {
  AuthService
} from '../../../core/auth/services/auth';

import {
  AuthenticationContext
} from '../../../core/auth/models/auth';

describe('Login', () => {

  let fixture: ComponentFixture<Login>;

  let component: Login;

  let routeContext: AuthenticationContext;

  const restoreSession = vi.fn(
    (_context: AuthenticationContext) =>
      of(false)
  );

  const busy = vi.fn(
    (_context: AuthenticationContext) =>
      false
  );

  const hasRole = vi.fn(() => false);

  const login = vi.fn();

  beforeEach(async () => {

    routeContext = 'TENANT';

    restoreSession.mockReset();
    restoreSession.mockReturnValue(of(false));

    busy.mockReset();
    busy.mockReturnValue(false);

    hasRole.mockReset();
    hasRole.mockReturnValue(false);

    login.mockReset();

    await TestBed.configureTestingModule({

      declarations: [
        Login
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
                  context: routeContext
                },

                parent: null,

                queryParamMap:
                  convertToParamMap({}),

                queryParams: {}
              };
            }
          }
        },

        {
          provide: AuthService,

          useValue: {
            busy,
            restoreSession,
            hasRole,
            login,
            tenantSelection: () => null
          }
        }
      ]

    }).compileComponents();
  });

  function createComponent(
    context: AuthenticationContext = 'TENANT'
  ): Login {

    routeContext = context;

    fixture = TestBed.createComponent(Login);

    component = fixture.componentInstance;

    return component;
  }

  it('should create login component', () => {

    expect(createComponent()).toBeTruthy();
  });

  it('should initialize with invalid empty form', () => {

    createComponent();

    expect(component.form.invalid)
      .toBe(true);
  });

  it('should contain only email and password controls', () => {

    createComponent();

    expect(
      Object.keys(component.form.controls).sort()
    ).toEqual([
      'email',
      'password'
    ]);
  });

  it('should validate required credentials', () => {

    createComponent();

    component.form.setValue({
      email: 'usuario@example.invalid',
      password: 'test-password'
    });

    expect(component.form.valid)
      .toBe(true);
  });

  it('should reject invalid email address', () => {

    createComponent();

    component.form.controls.email.setValue(
      'invalid-email'
    );

    expect(
      component.form.controls.email.hasError('email')
    ).toBe(true);
  });

  it('should reject empty email address', () => {

    createComponent();

    component.form.controls.email.setValue('');

    expect(
      component.form.controls.email.hasError('required')
    ).toBe(true);
  });

  it('should reject email exceeding maximum length', () => {

    createComponent();

    component.form.controls.email.setValue(
      `${'a'.repeat(250)}@example.invalid`
    );

    expect(
      component.form.controls.email.hasError('maxlength')
    ).toBe(true);
  });

  it('should reject empty password', () => {

    createComponent();

    component.form.controls.password.setValue('');

    expect(
      component.form.controls.password.hasError('required')
    ).toBe(true);
  });

  it('should toggle password visibility', () => {

    createComponent();

    expect(component.showPassword())
      .toBe(false);

    component.togglePassword();

    expect(component.showPassword())
      .toBe(true);

    component.togglePassword();

    expect(component.showPassword())
      .toBe(false);
  });

  it('should mark invalid credentials as touched', () => {

    createComponent();

    component.ngOnInit();

    component.submit();

    expect(component.form.controls.email.touched)
      .toBe(true);

    expect(component.form.controls.password.touched)
      .toBe(true);

    expect(login).not.toHaveBeenCalled();
  });

  it('should not submit while session is initializing', () => {

    createComponent();

    expect(component.initializing())
      .toBe(true);

    component.submit();

    expect(component.form.controls.email.touched)
      .toBe(false);

    expect(component.form.controls.password.touched)
      .toBe(false);

    expect(login).not.toHaveBeenCalled();
  });

  it('should not submit while authentication is busy', () => {

    createComponent();

    component.ngOnInit();

    busy.mockReturnValue(true);

    component.submit();

    expect(component.form.controls.email.touched)
      .toBe(false);

    expect(component.form.controls.password.touched)
      .toBe(false);

    expect(login).not.toHaveBeenCalled();
  });

  it('should finish initialization for anonymous session', () => {

    createComponent();

    component.ngOnInit();

    expect(component.initializing())
      .toBe(false);
  });

  const contexts = [
    {
      context: 'TENANT',
      heading: 'Acesse seu estabelecimento',
      description: 'Gerencie sua equipe, agenda e clientes.'
    },
    {
      context: 'PLATFORM',
      heading: 'Administração da plataforma',
      description: 'Gerencie a plataforma SpaFlow.'
    },
    {
      context: 'CUSTOMER',
      heading: 'Bem-vindo ao seu momento',
      description: 'Acompanhe seus agendamentos e atendimentos.'
    }
  ] as const;

  for (const scenario of contexts) {

    it(`should resolve ${scenario.context} authentication context`,
      () => {

        createComponent(scenario.context);

        expect(component.context)
          .toBe(scenario.context);

        expect(component.heading)
          .toBe(scenario.heading);

        expect(component.description)
          .toBe(scenario.description);
      }
    );

    it(`should restore only ${scenario.context} session`,
      () => {

        createComponent(scenario.context);

        component.ngOnInit();

        expect(restoreSession)
          .toHaveBeenCalledExactlyOnceWith(
            scenario.context
          );

        expect(component.initializing())
          .toBe(false);
      }
    );
  }
});
