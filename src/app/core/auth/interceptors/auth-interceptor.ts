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
  resolveAccessEndpointPolicy
} from '../policies/access-endpoint.policy';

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

  /*
   * Access exige resolução específica por método
   * HTTP e contexto explícito.
   */
  if (isAccessApiDestination(url)) {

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

      request.url,

      request.method
    )

    : null;

  const context = resolveRequestContext(

    request.url,

    explicitContext,

    request.method
  );

  // =====================================================
  // 1. REJEIÇÃO DE CONTEXTOS INVÁLIDOS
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
  // 2. REJEIÇÃO DE AUTORIZAÇÃO CONFLITANTE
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
  // 3. VALIDAÇÃO DO ESTADO DA SESSÃO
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

    if (

      context === 'TENANT'

      && (

        accessPolicy?.scope !== 'TENANT'

        || !originalUser.tenantId

        || originalUser.tenantId.toLowerCase()

        !== accessPolicy.tenantId
      )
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

  // =====================================================
  // 5. CLASSIFICAÇÃO DAS OPERAÇÕES DE SUPORTE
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

  /*
   * O erro representa uma resposta descartada
   * por mudança da sessão local.
   *
   * Não significa que a operação foi desfeita
   * no servidor.
   */
  const staleSessionError = (): HttpErrorResponse => {

    return new HttpErrorResponse({

      status: 0,

      statusText:
        'Authentication session changed',

      url: request.url
    });
  };

  // =====================================================
  // 7. RENOVAÇÃO CONTROLADA DA AUTENTICAÇÃO
  // =====================================================

  return next(authenticatedRequest).pipe(

    catchError((error: unknown) => {

      /*
       * Nunca repetir POST ou PATCH de suporte.
       *
       * Esta verificação ocorre antes de:
       *
       * - reutilizar um token atualizado;
       * - solicitar refresh;
       * - reenviar a requisição original.
       */
      if (supportGrantWrite) {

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
    // 8. PROTEÇÃO CONTRA RESPOSTAS DE SESSÕES ANTIGAS
    // =================================================

    map(event => {

      if (

        supportGrantEndpoint

        && event instanceof HttpResponse

        && !sameSessionIdentity()
      ) {

        throw staleSessionError();
      }

      return event;
    }),

    catchError((error: unknown) => {

      if (

        supportGrantEndpoint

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
