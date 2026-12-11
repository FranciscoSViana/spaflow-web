import { inject } from '@angular/core';

import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router
} from '@angular/router';

import { map } from 'rxjs';

import { AuthService } from '../services/auth';

import {
  AUTH_CONTEXT_ROUTES,
  AuthenticationContext
} from '../models/auth';

export function resolveRouteContext(
  route: ActivatedRouteSnapshot
): AuthenticationContext {

  const context = route.data['context'];

  if (
    context === 'PLATFORM'
    || context === 'CUSTOMER'
    || context === 'TENANT'
  ) {
    return context;
  }

  return route.parent
    ? resolveRouteContext(route.parent)
    : 'TENANT';
}

export const authGuard: CanActivateFn = (
  route,
  state
) => {

  const auth = inject(AuthService);
  const router = inject(Router);

  const context = resolveRouteContext(route);

  return auth.restoreSession(context).pipe(

    map(authenticated => {

      if (authenticated) {
        return true;
      }

      return router.createUrlTree(
        [AUTH_CONTEXT_ROUTES[context].login],
        {
          queryParams: {
            returnUrl: state.url
          }
        }
      );
    })
  );
};
