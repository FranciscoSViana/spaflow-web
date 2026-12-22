import {
  inject
} from '@angular/core';

import {
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpResponse
} from '@angular/common/http';

import {
  Router
} from '@angular/router';

import {
  catchError,
  map,
  switchMap,
  throwError
} from 'rxjs';

import {
  environment
} from '../../../../environments/environment';

import {
  AuthService
} from '../services/auth';

import {
  AUTH_CONTEXT_ROUTES,
  AuthenticationContext
} from '../models/auth';

import {
  AUTHENTICATION_CONTEXT
} from '../context/authentication-context';

import {
  isAccessApiDestination,
  isAccessContextAllowed,
  isSupportGrantEndpoint,
  isSupportGrantWriteEndpoint,
  isTenantEffectivePermissionsEndpoint,
  resolveAccessEndpointPolicy
} from '../policies/access-endpoint.policy';

const UUID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const NIL_UUID =
  '00000000-0000-0000-0000-000000000000';

function isValidIdentity(
  value: unknown
): value is string {

  return typeof value === 'string'

    && UUID_PATTERN.test(value)

    && value.toLowerCase() !== NIL_UUID;
}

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

    || /[\u0000-\u0020\u007f]/.test(path)

    || path.split('/').some(

      segment =>

        segment === '..'

        || segment === '.'
    )
  ) {

    return null;
  }

  const relative =
    path.substring(base.length);

  if (

    /^\/(?:auth|public)(?:\/|$)/.test(relative)

    || /^\/(?:platform|customer)\/auth(?:\/|$)/
      .test(relative)
  ) {

    return null;
  }

  if (isAccessApiDestination(url)) {

    return null;
  }

  // CMS da plataforma.
  if (/^\/website\/admin\/platform(?:\/|$)/.test(relative)) {

    return 'PLATFORM';
  }

  // CMS de um estabelecimento.
  const websiteTenantPath = relative.match(
    /^\/website\/admin\/([^/]+)(?:\/|$)/
  );

  if (
    websiteTenantPath
    && isValidIdentity(websiteTenantPath[1])
  ) {

    return 'TENANT';
  }

  // Endpoints publicos e destinos desconhecidos
  // destes modulos nao devem receber JWT.
  if (/^\/(?:website|onboarding)(?:\/|$)/.test(relative)) {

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

function isPlatformTenantDestination(
  url: string
): boolean {

  const path = url.split(/[?#]/, 1)[0];

  const relative = path.substring(
    environment.apiUrl.length
  );

  const uuid =
    '[0-9a-fA-F]{8}-'
    + '[0-9a-fA-F]{4}-'
    + '[0-9a-fA-F]{4}-'
    + '[0-9a-fA-F]{4}-'
    + '[0-9a-fA-F]{12}';

  const pattern = new RegExp(

    '^/admin/tenants'

    + '(?:/' + uuid

    + '(?:/access/provision'

    + '|/settings'

    + '|/booking-policy'

    + '|/domains)?'

    + ')?$'
  );

  return pattern.test(relative);
}

export function resolveRequestContext(

  url: string,

  explicitContext: AuthenticationContext | null,

  method: string = 'GET'

): AuthenticationContext | null {

  if (isAccessApiDestination(url)) {

    const policy = resolveAccessEndpointPolicy(

      url,

      method
    );

    if (

      policy === null

      || !isAccessContextAllowed(

        policy,

        explicitContext
      )
    ) {

      return null;
    }

    return explicitContext;
  }

  const inferredContext =
    resolveApiContext(url);

  if (!inferredContext) {

    return null;
  }

  if (explicitContext === null) {

    return inferredContext;
  }

  if (explicitContext === inferredContext) {

    return explicitContext;
  }

  if (

    explicitContext === 'PLATFORM'

    && inferredContext === 'TENANT'

    && isPlatformTenantDestination(url)
  ) {

    return 'PLATFORM';
  }

  return null;
}

export const authInterceptor: HttpInterceptorFn = (

  request,

  next

) => {

  const explicitContext =
    request.context.get(
      AUTHENTICATION_CONTEXT
    );

  const accessDestination =
    isAccessApiDestination(request.url);

  const accessPolicy = accessDestination

    ? resolveAccessEndpointPolicy(

      request.urlWithParams,

      request.method
    )

    : null;

  const context = resolveRequestContext(

    request.urlWithParams,

    explicitContext,

    request.method
  );

  // =====================================================
  // 1. REJEICAO DE CONTEXTOS INVALIDOS
  // =====================================================

  if (

    (accessDestination || explicitContext !== null)

    && !context
  ) {

    return throwError(() =>

      new HttpErrorResponse({

        status: 400,

        statusText:
          'Invalid authentication context',

        url: request.url
      })
    );
  }

  // =====================================================
  // 2. REJEICAO DE AUTORIZACAO CONFLITANTE
  // =====================================================

  if (

    (accessDestination || explicitContext !== null)

    && request.headers.has('Authorization')
  ) {

    return throwError(() =>

      new HttpErrorResponse({

        status: 400,

        statusText:
          'Conflicting authentication configuration',

        url: request.url
      })
    );
  }

  if (

    !context

    || request.headers.has('Authorization')
  ) {

    return next(request);
  }

  const auth = inject(AuthService);

  const router = inject(Router);

  // =====================================================
  // 3. VALIDACAO DO ESTADO DA SESSAO
  // =====================================================

  if (auth.busy(context)) {

    return throwError(() =>

      new HttpErrorResponse({

        status: 401,

        statusText:
          'Authentication operation in progress',

        url: request.url
      })
    );
  }

  const originalToken =
    auth.getAccessToken(context);

  if (!originalToken) {

    if (

      accessDestination

      || explicitContext !== null
    ) {

      return throwError(() =>

        new HttpErrorResponse({

          status: 401,

          statusText:
            'Authentication required',

          url: request.url
        })
      );
    }

    return next(request);
  }

  const originalUser =
    auth.user(context);

  const generation =
    auth.generation(context);

  // =====================================================
  // 4. ISOLAMENTO DO TENANT NA FEATURE ACCESS
  // =====================================================

  const websiteAdminPath =
    request.url.split(/[?#]/, 1)[0];

  const websiteTenantPrefix =
    `${environment.apiUrl}/website/admin/`;

  if (

    context === 'TENANT'

    && websiteAdminPath.startsWith(
      websiteTenantPrefix
    )
  ) {

    const destinationTenantId = websiteAdminPath

      .substring(websiteTenantPrefix.length)

      .split('/')[0];

    if (

      !auth.isAuthenticated('TENANT')

      || !originalUser

      || originalUser.context !== 'TENANT'

      || !isValidIdentity(originalUser.tenantId)

      || !isValidIdentity(destinationTenantId)

      || originalUser.tenantId.toLowerCase()

        !== destinationTenantId.toLowerCase()
    ) {

      return throwError(() =>

        new HttpErrorResponse({

          status: 403,

          statusText: 'Website tenant context mismatch',

          url: request.url
        })
      );
    }
  }

  if (accessDestination) {

    if (

      !auth.isAuthenticated(context)

      || !originalUser

      || originalUser.context !== context
    ) {

      return throwError(() =>

        new HttpErrorResponse({

          status: 401,

          statusText:
            'Invalid authentication session',

          url: request.url
        })
      );
    }

    if (context === 'TENANT') {

      const validTenantScope =

        accessPolicy?.scope === 'TENANT'

        && !!originalUser.tenantId

        && originalUser.tenantId.toLowerCase()
        === accessPolicy.tenantId;

      const validSelfScope =

        accessPolicy?.scope === 'TENANT_SELF'

        && accessPolicy.tenantId === null

        && isValidIdentity(originalUser.tenantId)

        && isValidIdentity(originalUser.userId);

      if (

        !validTenantScope

        && !validSelfScope
      ) {

        return throwError(() =>

          new HttpErrorResponse({

            status: 403,

            statusText:
              'Tenant context mismatch',

            url: request.url
          })
        );
      }
    }
  }

  // =====================================================
  // 5. CLASSIFICACAO DAS OPERACOES SENSIVEIS
  // =====================================================

  const supportGrantEndpoint =
    isSupportGrantEndpoint(

      request.url,

      request.method
    );

  const supportGrantWrite =
    isSupportGrantWriteEndpoint(

      request.url,

      request.method
    );

  const effectivePermissionsEndpoint =
    isTenantEffectivePermissionsEndpoint(

      request.urlWithParams,

      request.method
    );

  const managementPath =
    request.url.split(/[?#]/, 1)[0];

  const newManagementEndpoint =

    managementPath === `${environment.apiUrl}/platform/registrations`

    || managementPath.startsWith(
      `${environment.apiUrl}/platform/registrations/`
    )

    || managementPath.startsWith(
      `${environment.apiUrl}/website/admin/`
    );

  const newManagementWrite =

    newManagementEndpoint

    && !['GET', 'HEAD', 'OPTIONS'].includes(
      request.method
    );

  const protectResponseSession =

    supportGrantEndpoint

    || effectivePermissionsEndpoint

    || newManagementEndpoint;

  // =====================================================
  // 6. ENVIO DO TOKEN DO CONTEXTO CORRETO
  // =====================================================

  const authenticatedRequest = request.clone({

    setHeaders: {

      Authorization:
        `Bearer ${originalToken}`
    }
  });

  const sameSessionIdentity = (): boolean => {

    const current =
      auth.user(context);

    return auth.isAuthenticated(context)

      && auth.generation(context) === generation

      && current?.userId === originalUser?.userId

      && current?.tenantId === originalUser?.tenantId

      && current?.context === originalUser?.context;
  };

  const sameSession = (): boolean => {

    return !auth.busy(context)

      && sameSessionIdentity();
  };

  const staleSessionError = (): HttpErrorResponse => {

    return new HttpErrorResponse({

      status: 0,

      statusText:
        'Authentication session changed',

      url: request.url
    });
  };

  // =====================================================
  // 7. RENOVACAO CONTROLADA DA AUTENTICACAO
  // =====================================================

  return next(authenticatedRequest).pipe(

    catchError((error: unknown) => {

      /*
       * Nunca repetir automaticamente
       * operacoes de escrita de suporte.
       */
      if (supportGrantWrite || newManagementWrite) {

        return throwError(() => error);
      }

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

            Authorization:
              `Bearer ${currentToken}`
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

              || router.url.startsWith(
                `${prefix}/`
              )
            )
          ) {

            void router.navigate(

              [
                AUTH_CONTEXT_ROUTES[context].login
              ],

              {
                replaceUrl: true
              }
            );
          }

          return throwError(
            () => refreshError
          );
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
    }),

    // =================================================
    // 8. PROTECAO CONTRA RESPOSTAS DE SESSOES ANTIGAS
    // =================================================

    map(event => {

      if (

        protectResponseSession

        && event instanceof HttpResponse

        && !sameSessionIdentity()
      ) {

        throw staleSessionError();
      }

      return event;
    }),

    catchError((error: unknown) => {

      if (

        protectResponseSession

        && !sameSessionIdentity()
      ) {

        return throwError(
          () => staleSessionError()
        );
      }

      return throwError(() => error);
    })
  );
};
