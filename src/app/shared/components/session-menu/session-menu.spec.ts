import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import {
  provideRouter,
  Router
} from '@angular/router';

import {
  of,
  Subject,
  throwError
} from 'rxjs';

import { vi } from 'vitest';

import { SessionMenu } from './session-menu';

import {
  AuthService
} from '../../../core/auth/services/auth';

import {
  AUTH_CONTEXT_ROUTES,
  AuthenticationContext
} from '../../../core/auth/models/auth';

describe('SessionMenu', () => {

  let fixture: ComponentFixture<SessionMenu>;
  let component: SessionMenu;
  let router: Router;

  let busyContexts: Set<AuthenticationContext>;

  const contexts: readonly AuthenticationContext[] = [
    'PLATFORM',
    'TENANT',
    'CUSTOMER'
  ];

  const identities = {

    PLATFORM: {
      fullName: 'Administrador Global',
      userId: 'platform-user',
      email: 'platform@example.invalid',
      tenantId: null,
      role: 'PLATFORM_OWNER',
      context: 'PLATFORM'
    },

    TENANT: {
      fullName: 'Administrador Spa',
      userId: 'tenant-user',
      email: 'tenant@example.invalid',
      tenantId: '11111111-1111-4111-8111-111111111111',
      role: 'TENANT_OWNER',
      context: 'TENANT'
    },

    CUSTOMER: {
      fullName: 'Cliente Spa',
      userId: 'customer-user',
      email: 'customer@example.invalid',
      tenantId: null,
      role: 'CUSTOMER',
      context: 'CUSTOMER'
    }

  } as const;

  const labels: Record<AuthenticationContext, string> = {
    PLATFORM: 'Plataforma',
    TENANT: 'Administração',
    CUSTOMER: 'Cliente'
  };

  const auth = {
    user: vi.fn(),
    busy: vi.fn(),
    logout: vi.fn()
  };

  beforeEach(async () => {

    busyContexts = new Set<AuthenticationContext>();

    auth.user.mockReset();
    auth.busy.mockReset();
    auth.logout.mockReset();

    auth.user.mockImplementation(
      (context: AuthenticationContext) => identities[context]
    );

    auth.busy.mockImplementation(
      (context: AuthenticationContext) =>
        busyContexts.has(context)
    );

    auth.logout.mockReturnValue(of(undefined));

    await TestBed.configureTestingModule({

      declarations: [
        SessionMenu
      ],

      providers: [

        provideRouter([]),

        {
          provide: AuthService,
          useValue: auth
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
    context: AuthenticationContext = 'TENANT'
  ): SessionMenu {

    fixture = TestBed.createComponent(SessionMenu);

    fixture.componentRef.setInput(
      'context',
      context
    );

    component = fixture.componentInstance;

    fixture.detectChanges();

    return component;
  }

  function element(): HTMLElement {

    return fixture.nativeElement as HTMLElement;
  }

  function logoutButton(): HTMLButtonElement {

    return element().querySelector<HTMLButtonElement>(
      'button[type="button"]'
    )!;
  }

  for (const context of contexts) {

    it(`should create the menu for ${context}`, () => {

      create(context);

      expect(component).toBeTruthy();
      expect(component.context()).toBe(context);
      expect(component.logoutError()).toBe(false);
    });

    it(`should display only the ${context} identity`, () => {

      create(context);

      const identity = element().querySelector(
        '.session-identity'
      );

      expect(identity).not.toBeNull();

      expect(
        identity?.querySelector('strong')?.textContent?.trim()
      ).toBe(identities[context].fullName);

      expect(
        identity?.querySelector('small')?.textContent?.trim()
      ).toBe(labels[context]);

      for (const other of contexts) {

        if (other !== context) {

          expect(element().textContent)
            .not.toContain(identities[other].fullName);
        }
      }

      expect(auth.user).toHaveBeenCalledWith(context);
    });

    it(`should logout only the ${context} session`, () => {

      create(context);

      component.logout();

      expect(auth.logout)
        .toHaveBeenCalledExactlyOnceWith(context);

      for (const other of contexts) {

        if (other !== context) {

          expect(auth.logout)
            .not.toHaveBeenCalledWith(other);
        }
      }
    });

    it(`should navigate to the ${context} login after logout`, () => {

      create(context);

      component.logout();

      expect(router.navigate)
        .toHaveBeenCalledExactlyOnceWith(
          [AUTH_CONTEXT_ROUTES[context].login],
          {
            replaceUrl: true
          }
        );

      expect(component.logoutError()).toBe(false);
    });

    it(`should prevent logout while ${context} is busy`, () => {

      busyContexts.add(context);

      create(context);

      component.logout();

      expect(auth.logout).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it(`should disable the logout button while ${context} is busy`, () => {

      busyContexts.add(context);

      create(context);

      expect(logoutButton().disabled).toBe(true);

      expect(logoutButton().textContent?.trim())
        .toBe('Saindo...');
    });

    it(`should allow logout when another context is busy: ${context}`, () => {

      contexts
        .filter(other => other !== context)
        .forEach(other => busyContexts.add(other));

      create(context);

      expect(logoutButton().disabled).toBe(false);

      component.logout();

      expect(auth.logout)
        .toHaveBeenCalledExactlyOnceWith(context);
    });

    it(`should handle logout failure in ${context}`, () => {

      auth.logout.mockReturnValue(
        throwError(() => new Error('Internal server error'))
      );

      create(context);

      component.logout();

      expect(component.logoutError()).toBe(true);

      expect(router.navigate).not.toHaveBeenCalled();

      fixture.detectChanges();

      const alert = element().querySelector(
        '[role="alert"]'
      );

      expect(alert).not.toBeNull();

      expect(alert?.textContent)
        .toContain('não foi possível');

      expect(element().textContent)
        .not.toContain('Internal server error');
    });
  }

  it('should render an enabled logout button when idle', () => {

    create();

    expect(logoutButton().disabled).toBe(false);

    expect(logoutButton().textContent?.trim())
      .toBe('Sair');
  });

  it('should invoke logout when the button is clicked', () => {

    create('TENANT');

    logoutButton().click();

    expect(auth.logout)
      .toHaveBeenCalledExactlyOnceWith('TENANT');
  });

  it('should not display an identity when the user is absent', () => {

    auth.user.mockReturnValue(null);

    create();

    expect(
      element().querySelector('.session-identity')
    ).toBeNull();
  });

  it('should not display a logout error initially', () => {

    create();

    expect(component.logoutError()).toBe(false);

    expect(
      element().querySelector('[role="alert"]')
    ).toBeNull();
  });

  it('should clear the previous error when logout is retried', () => {

    auth.logout.mockReturnValueOnce(
      throwError(() => new Error('Temporary failure'))
    );

    create();

    component.logout();

    expect(component.logoutError()).toBe(true);

    component.logout();

    expect(component.logoutError()).toBe(false);
    expect(auth.logout).toHaveBeenCalledTimes(2);

    expect(router.navigate)
      .toHaveBeenCalledExactlyOnceWith(
        [AUTH_CONTEXT_ROUTES.TENANT.login],
        {
          replaceUrl: true
        }
      );
  });

  it('should wait for logout completion before navigating', () => {

    const pending = new Subject<void>();

    auth.logout.mockReturnValue(pending);

    create('CUSTOMER');

    component.logout();

    expect(router.navigate).not.toHaveBeenCalled();

    pending.next(undefined);
    pending.complete();

    expect(router.navigate)
      .toHaveBeenCalledExactlyOnceWith(
        [AUTH_CONTEXT_ROUTES.CUSTOMER.login],
        {
          replaceUrl: true
        }
      );
  });

  it('should prevent repeated logout while processing', () => {

    const pending = new Subject<void>();

    auth.logout.mockImplementation(
      (context: AuthenticationContext) => {

        busyContexts.add(context);

        return pending;
      }
    );

    create('PLATFORM');

    component.logout();
    component.logout();

    expect(auth.logout)
      .toHaveBeenCalledExactlyOnceWith('PLATFORM');

    expect(router.navigate).not.toHaveBeenCalled();

    busyContexts.delete('PLATFORM');

    pending.next(undefined);
    pending.complete();

    expect(router.navigate).toHaveBeenCalledTimes(1);
  });

  it('should unsubscribe from logout when destroyed', () => {

    const pending = new Subject<void>();

    auth.logout.mockReturnValue(pending);

    create('TENANT');

    component.logout();

    expect(pending.observed).toBe(true);

    fixture.destroy();

    expect(pending.observed).toBe(false);

    pending.next(undefined);
    pending.complete();

    expect(router.navigate).not.toHaveBeenCalled();
  });
});
