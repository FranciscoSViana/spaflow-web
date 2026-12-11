import { inject } from '@angular/core';

import {
  HttpErrorResponse,
  HttpInterceptorFn
} from '@angular/common/http';

import { Router } from '@angular/router';

import {
  catchError,
  switchMap,
  throwError
} from 'rxjs';

import { environment } from '../../../../environments/environment';

import { AuthService } from '../services/auth';

import {
  AUTH_CONTEXT_ROUTES,
  AuthenticationContext
} from '../models/auth';

export function resolveApiContext(
  url: string
): AuthenticationContext | null {

  const base = environment.apiUrl;
  const path = url.split(/[?#]/, 1)[0];

  if (
    !path.startsWith(`${base}/`)
    || path.includes('\\')
    || path.includes('%')
    || path.includes('//')
    || path.split('/').some(
      segment => segment === '..' || segment === '.'
    )
  ) {
    return null;
  }

  const relative = path.substring(base.length);

  if (
    /^\/(?:auth|public)(?:\/|$)/.test(relative)
    || /^\/(?:platform|customer)\/auth(?:\/|$)/
      .test(relative)
  ) {
    return null;
  }

  if (/^\/platform(?:\/|$)/.test(relative)) {
    return 'PLATFORM';
  }

  if (/^\/customer(?:\/|$)/.test(relative)) {
    return 'CUSTOMER';
  }

  return 'TENANT';
}

export const authInterceptor: HttpInterceptorFn = (
  request,
  next
) => {

  const context = resolveApiContext(request.url);

  if (
    !context
    || request.headers.has('Authorization')
  ) {
    return next(request);
  }

  const auth = inject(AuthService);
  const router = inject(Router);

  const originalToken = auth.getAccessToken(context);

  if (!originalToken) {
    return next(request);
  }

  const originalUser = auth.user(context);
  const generation = auth.generation(context);

  const authenticatedRequest = request.clone({
    setHeaders: {
      Authorization: `Bearer ${originalToken}`
    }
  });

  const sameSession = (): boolean => {

    const current = auth.user(context);

    return auth.isAuthenticated(context)
      && auth.generation(context) === generation
      && current?.userId === originalUser?.userId
      && current?.tenantId === originalUser?.tenantId
      && current?.context === originalUser?.context;
  };

  return next(authenticatedRequest).pipe(

    catchError((error: unknown) => {

      if (
        !(error instanceof HttpErrorResponse)
        || error.status !== 401
        || auth.busy(context)
        || !sameSession()
      ) {
        return throwError(() => error);
      }

      const currentToken =
        auth.getAccessToken(context);

      if (
        currentToken
        && currentToken !== originalToken
      ) {
        return next(request.clone({
          setHeaders: {
            Authorization: `Bearer ${currentToken}`
          }
        }));
      }

      return auth.refresh(context).pipe(

        catchError(refreshError => {

          const prefix = context === 'TENANT'
            ? '/admin'
            : context === 'PLATFORM'
              ? '/platform'
              : '/customer';

          if (
            !auth.isAuthenticated(context)
            && (
              router.url === prefix
              || router.url.startsWith(`${prefix}/`)
            )
          ) {
            void router.navigate(
              [AUTH_CONTEXT_ROUTES[context].login],
              {
                replaceUrl: true
              }
            );
          }

          return throwError(() => refreshError);
        }),

        switchMap(response => {

          if (!sameSession()) {
            return throwError(() => error);
          }

          return next(request.clone({
            setHeaders: {
              Authorization:
                `Bearer ${response.accessToken}`
            }
          }));
        })
      );
    })
  );
};
