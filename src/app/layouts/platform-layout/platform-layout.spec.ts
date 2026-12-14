import {
  signal
} from '@angular/core';

import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import {
  provideRouter,
  RouterLink
} from '@angular/router';

import {
  By
} from '@angular/platform-browser';

import {
  of
} from 'rxjs';

import {
  vi
} from 'vitest';

import {
  PlatformLayout
} from './platform-layout';

import {
  LayoutsModule
} from '../layouts-module';

import {
  AuthService
} from '../../core/auth/services/auth';

import {
  AuthenticatedUser,
  AuthenticationContext,
  AuthenticationRole,
  PlatformRole
} from '../../core/auth/models/auth';

import {
  SessionMenu
} from '../../shared/components/session-menu/session-menu';

describe('PlatformLayout', () => {

  let fixture: ComponentFixture<PlatformLayout>;

  let component: PlatformLayout;

  const sessions = signal<
    Record<AuthenticationContext, AuthenticatedUser | null>
  >({
    PLATFORM: null,
    TENANT: null,
    CUSTOMER: null
  });

  const authenticated = signal<
    Record<AuthenticationContext, boolean>
  >({
    PLATFORM: false,
    TENANT: false,
    CUSTOMER: false
  });

  const authMock = {

    user: vi.fn(
      (
        context: AuthenticationContext = 'TENANT'
      ): AuthenticatedUser | null =>
        sessions()[context]
    ),

    busy: vi.fn(
      (
        _context: AuthenticationContext = 'TENANT'
      ): boolean => false
    ),

    isAuthenticated: vi.fn(
      (
        context: AuthenticationContext = 'TENANT'
      ): boolean =>
        authenticated()[context]
        && sessions()[context] !== null
    ),

    hasRole: vi.fn(
      (
        roles: readonly string[],
        context: AuthenticationContext = 'TENANT'
      ): boolean => {

        const user = sessions()[context];

        return authenticated()[context]
          && user !== null
          && roles.includes(user.role);
      }
    ),

    logout: vi.fn(
      (
        _context: AuthenticationContext = 'TENANT'
      ) => of(undefined)
    )
  };

  function createUser(
    context: AuthenticationContext,
    role: AuthenticationRole
  ): AuthenticatedUser {

    return {

      userId:
        '10000000-0000-4000-8000-000000000001',

      tenantId: context === 'TENANT'
        ? '20000000-0000-4000-8000-000000000001'
        : null,

      fullName: 'Usuário de teste',

      email: 'layout@spaflow.test',

      role,

      context
    };
  }

  function setSession(
    context: AuthenticationContext,
    user: AuthenticatedUser | null,
    isAuthenticated: boolean
  ): void {

    sessions.update(current => ({
      ...current,
      [context]: user
    }));

    authenticated.update(current => ({
      ...current,
      [context]: isAuthenticated
    }));

    fixture.detectChanges();
  }

  function authenticatePlatform(
    role: PlatformRole
  ): void {

    setSession(
      'PLATFORM',
      createUser('PLATFORM', role),
      true
    );
  }

  function navigationDestinations(): string[] {

    return fixture.debugElement.queryAll(
      By.directive(RouterLink)
    ).map(link =>

      link.injector.get(RouterLink)
        .urlTree?.toString() ?? ''
    );
  }

  function accessNavigationCount(): number {

    return navigationDestinations().filter(
      destination =>
        destination === '/platform/access'
    ).length;
  }

  beforeEach(async () => {

    vi.clearAllMocks();

    sessions.set({
      PLATFORM: null,
      TENANT: null,
      CUSTOMER: null
    });

    authenticated.set({
      PLATFORM: false,
      TENANT: false,
      CUSTOMER: false
    });

    await TestBed.configureTestingModule({

      imports: [
        LayoutsModule
      ],

      providers: [

        provideRouter([]),

        {
          provide: AuthService,
          useValue: authMock
        }
      ],

      errorOnUnknownElements: true,

      errorOnUnknownProperties: true

    }).compileComponents();

    fixture = TestBed.createComponent(
      PlatformLayout
    );

    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  // Cenários originais.

  it('should create the layout', () => {

    expect(component).toBeTruthy();
  });

  it('should render the router outlet', () => {

    expect(
      fixture.nativeElement.querySelector(
        'router-outlet'
      )
    ).not.toBeNull();
  });

  it('should render exactly one session menu', () => {

    const menus = fixture.debugElement.queryAll(
      By.directive(SessionMenu)
    );

    expect(menus.length).toBe(1);
  });

  it('should bind the session menu to PLATFORM context', () => {

    const menu = fixture.debugElement.query(
      By.directive(SessionMenu)
    );

    expect(menu).not.toBeNull();

    const sessionMenu =
      menu.componentInstance as SessionMenu;

    expect(sessionMenu.context()).toBe('PLATFORM');
  });

  // Autorização da navegação administrativa.

  it('should require PLATFORM_OWNER in PLATFORM context', () => {

    expect(authMock.hasRole).toHaveBeenCalledWith(
      ['PLATFORM_OWNER'],
      'PLATFORM'
    );
  });

  it('should allow access management for PLATFORM_OWNER', () => {

    authenticatePlatform('PLATFORM_OWNER');

    expect(component.canManageAccess()).toBe(true);

    expect(accessNavigationCount()).toBe(1);
  });

  it.each([
    'PLATFORM_ADMIN',
    'PLATFORM_SUPPORT',
    'PLATFORM_AUDITOR'
  ] as const)(
    'should hide access management for %s',
    role => {

      authenticatePlatform(role);

      expect(component.canManageAccess()).toBe(false);

      expect(accessNavigationCount()).toBe(0);
    }
  );

  it('should hide access management for an anonymous session', () => {

    expect(component.canManageAccess()).toBe(false);

    expect(accessNavigationCount()).toBe(0);
  });

  it('should reject a platform owner without authentication', () => {

    setSession(
      'PLATFORM',
      createUser('PLATFORM', 'PLATFORM_OWNER'),
      false
    );

    expect(component.canManageAccess()).toBe(false);

    expect(accessNavigationCount()).toBe(0);
  });

  it('should not use a tenant owner session for platform authorization', () => {

    setSession(
      'TENANT',
      createUser('TENANT', 'TENANT_OWNER'),
      true
    );

    expect(component.canManageAccess()).toBe(false);

    expect(accessNavigationCount()).toBe(0);
  });

  it('should not use a customer session for platform authorization', () => {

    setSession(
      'CUSTOMER',
      createUser('CUSTOMER', 'CUSTOMER'),
      true
    );

    expect(component.canManageAccess()).toBe(false);

    expect(accessNavigationCount()).toBe(0);
  });

  it('should hide access management after role downgrade', () => {

    authenticatePlatform('PLATFORM_OWNER');

    expect(accessNavigationCount()).toBe(1);

    authenticatePlatform('PLATFORM_SUPPORT');

    expect(component.canManageAccess()).toBe(false);

    expect(accessNavigationCount()).toBe(0);
  });

  it('should show access management after role upgrade', () => {

    authenticatePlatform('PLATFORM_ADMIN');

    expect(accessNavigationCount()).toBe(0);

    authenticatePlatform('PLATFORM_OWNER');

    expect(component.canManageAccess()).toBe(true);

    expect(accessNavigationCount()).toBe(1);
  });

  it('should hide access management after session termination', () => {

    authenticatePlatform('PLATFORM_OWNER');

    expect(accessNavigationCount()).toBe(1);

    setSession(
      'PLATFORM',
      null,
      false
    );

    expect(component.canManageAccess()).toBe(false);

    expect(accessNavigationCount()).toBe(0);
  });

  it('should preserve platform authorization when tenant session changes', () => {

    authenticatePlatform('PLATFORM_OWNER');

    setSession(
      'TENANT',
      createUser('TENANT', 'TENANT_OWNER'),
      true
    );

    expect(component.canManageAccess()).toBe(true);

    expect(accessNavigationCount()).toBe(1);

    setSession(
      'TENANT',
      null,
      false
    );

    expect(component.canManageAccess()).toBe(true);

    expect(accessNavigationCount()).toBe(1);
  });

  it('should preserve general platform navigation without access management', () => {

    authenticatePlatform('PLATFORM_SUPPORT');

    const destinations = navigationDestinations();

    expect(destinations).toContain(
      '/platform/overview'
    );

    expect(destinations).toContain(
      '/platform/tenants'
    );

    expect(destinations).not.toContain(
      '/platform/access'
    );
  });

  it('should preserve exactly one session menu after authorization changes', () => {

    authenticatePlatform('PLATFORM_OWNER');

    authenticatePlatform('PLATFORM_AUDITOR');

    const menus = fixture.debugElement.queryAll(
      By.directive(SessionMenu)
    );

    expect(menus).toHaveLength(1);

    expect(
      (menus[0].componentInstance as SessionMenu)
        .context()
    ).toBe('PLATFORM');
  });
});
