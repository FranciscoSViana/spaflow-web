import { TestBed } from '@angular/core/testing';

import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree
} from '@angular/router';

import {
  firstValueFrom,
  Observable,
  of
} from 'rxjs';

import { vi } from 'vitest';

import { roleGuard } from './role-guard';

import { AuthService } from '../services/auth';

import {
  AuthenticationContext,
  AuthenticationRole
} from '../models/auth';

describe('roleGuard', () => {

  let sessions: Record<
    AuthenticationContext,
    AuthenticationRole | null
  >;

  const restoreSession = vi.fn(
    (context: AuthenticationContext) =>
      of(sessions[context] !== null)
  );

  const hasRole = vi.fn(
    (
      roles: readonly string[],
      context: AuthenticationContext
    ): boolean => {

      const role = sessions[context];

      return role !== null
        && roles.includes(role);
    }
  );

  beforeEach(() => {

    sessions = {
      PLATFORM: null,
      TENANT: null,
      CUSTOMER: null
    };

    restoreSession.mockClear();
    hasRole.mockClear();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            restoreSession,
            hasRole
          }
        }
      ]
    });
  });

  function route(
    data: Record<string, unknown> = {},
    parent: ActivatedRouteSnapshot | null = null
  ): ActivatedRouteSnapshot {

    return {
      data,
      parent
    } as ActivatedRouteSnapshot;
  }

  async function execute(
    snapshot: ActivatedRouteSnapshot,
    url: string
  ): Promise<boolean | UrlTree> {

    const result = TestBed.runInInjectionContext(() =>
      roleGuard(
        snapshot,
        { url } as RouterStateSnapshot
      )
    );

    return firstValueFrom(
      result as Observable<boolean | UrlTree>
    );
  }

  function serialize(
    result: boolean | UrlTree
  ): string {

    expect(result).toBeInstanceOf(UrlTree);

    return TestBed.inject(Router)
      .serializeUrl(result as UrlTree);
  }

  const scenarios = [
    {
      context: 'PLATFORM',
      role: 'PLATFORM_OWNER',
      destination: '/platform/overview',
      login: '/platform/login'
    },
    {
      context: 'TENANT',
      role: 'TENANT_OWNER',
      destination: '/admin/dashboard',
      login: '/admin/login'
    },
    {
      context: 'CUSTOMER',
      role: 'CUSTOMER',
      destination: '/customer/dashboard',
      login: '/customer/login'
    }
  ] as const;

  for (const scenario of scenarios) {

    it(`should allow authorized ${scenario.context} role`,
      async () => {

        sessions[scenario.context] = scenario.role;

        const result = await execute(
          route({
            context: scenario.context,
            roles: [scenario.role]
          }),
          scenario.destination
        );

        expect(result).toBe(true);

        expect(restoreSession)
          .toHaveBeenCalledExactlyOnceWith(
            scenario.context
          );

        expect(hasRole)
          .toHaveBeenCalledExactlyOnceWith(
            [scenario.role],
            scenario.context
          );
      }
    );

    it(`should redirect anonymous ${scenario.context} users`,
      async () => {

        const result = await execute(
          route({
            context: scenario.context,
            roles: [scenario.role]
          }),
          scenario.destination
        );

        expect(serialize(result)).toBe(
          `${scenario.login}?returnUrl=${encodeURIComponent(scenario.destination)
          }`
        );

        expect(hasRole).not.toHaveBeenCalled();
      }
    );
  }

  it('should deny tenant users without required role',
    async () => {

      sessions.TENANT = 'TENANT_STAFF';

      const result = await execute(
        route({
          context: 'TENANT',
          roles: ['TENANT_OWNER']
        }),
        '/admin/dashboard'
      );

      expect(serialize(result)).toBe('/403');
    }
  );

  it('should deny platform users without required role',
    async () => {

      sessions.PLATFORM = 'PLATFORM_AUDITOR';

      const result = await execute(
        route({
          context: 'PLATFORM',
          roles: ['PLATFORM_OWNER']
        }),
        '/platform/overview'
      );

      expect(serialize(result)).toBe('/403');
    }
  );

  it('should not authorize tenant session on platform route',
    async () => {

      sessions.TENANT = 'TENANT_OWNER';

      const result = await execute(
        route({
          context: 'PLATFORM',
          roles: ['PLATFORM_OWNER']
        }),
        '/platform/overview'
      );

      expect(serialize(result)).toBe(
        '/platform/login?returnUrl=%2Fplatform%2Foverview'
      );

      expect(restoreSession)
        .not.toHaveBeenCalledWith('TENANT');
    }
  );

  it('should not authorize platform session on tenant route',
    async () => {

      sessions.PLATFORM = 'PLATFORM_OWNER';

      const result = await execute(
        route({
          context: 'TENANT',
          roles: ['TENANT_OWNER']
        }),
        '/admin/dashboard'
      );

      expect(serialize(result)).toBe(
        '/admin/login?returnUrl=%2Fadmin%2Fdashboard'
      );
    }
  );

  it('should not authorize customer session on tenant route',
    async () => {

      sessions.CUSTOMER = 'CUSTOMER';

      const result = await execute(
        route({
          context: 'TENANT',
          roles: ['TENANT_OWNER']
        }),
        '/admin/dashboard'
      );

      expect(serialize(result)).toBe(
        '/admin/login?returnUrl=%2Fadmin%2Fdashboard'
      );
    }
  );

  it('should not authorize administrative session on customer route',
    async () => {

      sessions.PLATFORM = 'PLATFORM_OWNER';
      sessions.TENANT = 'TENANT_OWNER';

      const result = await execute(
        route({
          context: 'CUSTOMER',
          roles: ['CUSTOMER']
        }),
        '/customer/dashboard'
      );

      expect(serialize(result)).toBe(
        '/customer/login?returnUrl=%2Fcustomer%2Fdashboard'
      );
    }
  );

  it('should inherit roles and context from parent route',
    async () => {

      sessions.PLATFORM = 'PLATFORM_ADMIN';

      const parent = route({
        context: 'PLATFORM',
        roles: [
          'PLATFORM_OWNER',
          'PLATFORM_ADMIN'
        ]
      });

      const result = await execute(
        route({}, parent),
        '/platform/overview'
      );

      expect(result).toBe(true);

      expect(hasRole)
        .toHaveBeenCalledExactlyOnceWith(
          [
            'PLATFORM_OWNER',
            'PLATFORM_ADMIN'
          ],
          'PLATFORM'
        );
    }
  );

  it('should prioritize explicit child roles',
    async () => {

      sessions.TENANT = 'TENANT_STAFF';

      const parent = route({
        context: 'TENANT',
        roles: [
          'TENANT_OWNER',
          'TENANT_STAFF'
        ]
      });

      const child = route({
        roles: ['TENANT_OWNER']
      }, parent);

      const result = await execute(
        child,
        '/admin/dashboard'
      );

      expect(serialize(result)).toBe('/403');
    }
  );

  it('should deny authenticated users when no roles are configured',
    async () => {

      sessions.TENANT = 'TENANT_OWNER';

      const result = await execute(
        route({
          context: 'TENANT'
        }),
        '/admin/dashboard'
      );

      expect(serialize(result)).toBe('/403');

      expect(hasRole).not.toHaveBeenCalled();
    }
  );

  it('should isolate roles when multiple sessions coexist',
    async () => {

      sessions.PLATFORM = 'PLATFORM_OWNER';
      sessions.TENANT = 'TENANT_STAFF';
      sessions.CUSTOMER = 'CUSTOMER';

      const result = await execute(
        route({
          context: 'TENANT',
          roles: ['TENANT_OWNER']
        }),
        '/admin/dashboard'
      );

      expect(serialize(result)).toBe('/403');

      expect(hasRole)
        .toHaveBeenCalledExactlyOnceWith(
          ['TENANT_OWNER'],
          'TENANT'
        );
    }
  );

  it('should allow any matching configured role',
    async () => {

      sessions.TENANT = 'TENANT_MANAGER';

      const result = await execute(
        route({
          context: 'TENANT',
          roles: [
            'TENANT_OWNER',
            'TENANT_ADMIN',
            'TENANT_MANAGER'
          ]
        }),
        '/admin/dashboard'
      );

      expect(result).toBe(true);
    }
  );
});
