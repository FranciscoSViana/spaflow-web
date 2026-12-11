import { inject } from '@angular/core';

import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router
} from '@angular/router';

import { map } from 'rxjs';

import { AuthService } from '../services/auth';

import {
  AUTH_CONTEXT_ROUTES
} from '../models/auth';

import { resolveRouteContext } from './auth-guard';

function resolveRoles(
  route: ActivatedRouteSnapshot
): readonly string[] {

  const roles = route.data['roles'] as
    readonly string[] | undefined;

  if (roles?.length) {
    return roles;
  }

  return route.parent
    ? resolveRoles(route.parent)
    : [];
}

export const roleGuard: CanActivateFn = (
  route,
  state
) => {

  const auth = inject(AuthService);
  const router = inject(Router);

  const context = resolveRouteContext(route);
  const roles = resolveRoles(route);

  return auth.restoreSession(context).pipe(

    map(authenticated => {

      if (!authenticated) {

        return router.createUrlTree(
          [AUTH_CONTEXT_ROUTES[context].login],
          {
            queryParams: {
              returnUrl: state.url
            }
          }
        );
      }

      if (
        !roles.length
        || !auth.hasRole(roles, context)
      ) {
        return router.createUrlTree(['/403']);
      }

      return true;
    })
  );
};
