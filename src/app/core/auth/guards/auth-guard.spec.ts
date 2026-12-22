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

import {
  authGuard,
  resolveRouteContext
} from './auth-guard';

import { AuthService } from '../services/auth';

import {
  AuthenticationContext
} from '../models/auth';

describe('authGuard', () => {

  let authenticated: boolean;

  const restoreSession = vi.fn(
    (_context: AuthenticationContext) =>
      of(authenticated)
  );

  beforeEach(() => {

    TestBed.resetTestingModule();

    authenticated = false;

    restoreSession.mockClear();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            restoreSession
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
      authGuard(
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

  const contexts = [
    {
      context: 'TENANT',
      destination: '/admin/dashboard',
      login: '/admin/login'
    },
    {
      context: 'PLATFORM',
      destination: '/platform/overview',
      login: '/platform/login'
    },
    {
      context: 'CUSTOMER',
      destination: '/customer/dashboard',
      login: '/customer/login'
    }
  ] as const;

  for (const scenario of contexts) {

    it(`should allow authenticated ${scenario.context} users`,
      async () => {

        authenticated = true;

        const result = await execute(
          route({
            context: scenario.context
          }),
          scenario.destination
        );

        expect(result).toBe(true);

        expect(restoreSession)
          .toHaveBeenCalledExactlyOnceWith(
            scenario.context
          );
      }
    );

    it(`should redirect anonymous ${scenario.context} users`,
      async () => {

        const result = await execute(
          route({
            context: scenario.context
          }),
          scenario.destination
        );

        expect(serialize(result)).toBe(
          `${scenario.login}?returnUrl=${encodeURIComponent(scenario.destination)
          }`
        );

        expect(restoreSession)
          .toHaveBeenCalledExactlyOnceWith(
            scenario.context
          );
      }
    );
  }

  it('should inherit context from parent route',
    async () => {

      authenticated = true;

      const parent = route({
        context: 'PLATFORM'
      });

      const child = route({}, parent);

      expect(
        await execute(child, '/platform/overview')
      ).toBe(true);

      expect(restoreSession)
        .toHaveBeenCalledExactlyOnceWith('PLATFORM');
    }
  );

  it('should inherit context from ancestor route', () => {

    const ancestor = route({
      context: 'CUSTOMER'
    });

    const parent = route({}, ancestor);
    const child = route({}, parent);

    expect(resolveRouteContext(child))
      .toBe('CUSTOMER');
  });

  it('should prioritize explicit child context', () => {

    const parent = route({
      context: 'PLATFORM'
    });

    const child = route({
      context: 'CUSTOMER'
    }, parent);

    expect(resolveRouteContext(child))
      .toBe('CUSTOMER');
  });

  it('should default to tenant context', () => {

    expect(resolveRouteContext(route()))
      .toBe('TENANT');
  });

  it('should ignore unsupported context values', () => {

    const parent = route({
      context: 'PLATFORM'
    });

    const child = route({
      context: 'INVALID_CONTEXT'
    }, parent);

    expect(resolveRouteContext(child))
      .toBe('PLATFORM');
  });

  it('should preserve return url query parameters',
    async () => {

      const destination =
        '/admin/dashboard?page=2&status=ACTIVE';

      const result = await execute(
        route({
          context: 'TENANT'
        }),
        destination
      );

      expect(result).toBeInstanceOf(UrlTree);

      expect(
        (result as UrlTree).queryParams['returnUrl']
      ).toBe(destination);
    }
  );

  it('should not restore another authentication context',
    async () => {

      authenticated = true;

      await execute(
        route({
          context: 'CUSTOMER'
        }),
        '/customer/dashboard'
      );

      expect(restoreSession)
        .toHaveBeenCalledTimes(1);

      expect(restoreSession)
        .not.toHaveBeenCalledWith('TENANT');

      expect(restoreSession)
        .not.toHaveBeenCalledWith('PLATFORM');
    }
  );
});
