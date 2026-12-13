import {
  inject,
  Injectable,
  signal
} from '@angular/core';

import {
  HttpClient,
  HttpHeaders
} from '@angular/common/http';

import {
  Observable,
  catchError,
  defer,
  finalize,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError
} from 'rxjs';

import { environment } from '../../../../environments/environment';

import {
  AUTH_CONTEXT_ROUTES,
  CONTEXT_ROLES,
  AuthenticatedUser,
  AuthenticationContext,
  AuthenticationStatus,
  AuthResponse,
  CsrfResponse,
  LoginRequest,
  LoginResult,
  SelectTenantRequest,
  TenantSelectionResponse,
  isTenantSelection
} from '../models/auth';

interface SessionState {
  readonly accessToken: string | null;
  readonly user: AuthenticatedUser | null;
  readonly status: AuthenticationStatus;
  readonly busy: boolean;
  readonly generation: number;
}

function emptySession(): SessionState {
  return {
    accessToken: null,
    user: null,
    status: 'unknown',
    busy: false,
    generation: 0
  };
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly http = inject(HttpClient);

  private readonly sessions = signal<
    Record<AuthenticationContext, SessionState>
  >({
    PLATFORM: emptySession(),
    TENANT: emptySession(),
    CUSTOMER: emptySession()
  });

  private readonly refreshRequests = new Map<
    AuthenticationContext,
    Observable<AuthResponse>
  >();

  private readonly selectionState =
    signal<TenantSelectionResponse | null>(null);

  private readonly allowedCsrfDestinations =
    this.createAllowedCsrfDestinations();

  readonly tenantSelection =
    this.selectionState.asReadonly();

  user(
    context: AuthenticationContext = 'TENANT'
  ): AuthenticatedUser | null {
    return this.sessions()[context].user;
  }

  status(
    context: AuthenticationContext = 'TENANT'
  ): AuthenticationStatus {
    return this.sessions()[context].status;
  }

  busy(
    context: AuthenticationContext = 'TENANT'
  ): boolean {
    return this.sessions()[context].busy;
  }

  getAccessToken(
    context: AuthenticationContext = 'TENANT'
  ): string | null {
    return this.sessions()[context].accessToken;
  }

  generation(
    context: AuthenticationContext
  ): number {
    return this.sessions()[context].generation;
  }

  isAuthenticated(
    context: AuthenticationContext = 'TENANT'
  ): boolean {
    const session = this.sessions()[context];

    return session.status === 'authenticated'
      && session.accessToken !== null
      && session.user !== null;
  }

  hasRole(
    roles: readonly string[],
    context: AuthenticationContext = 'TENANT'
  ): boolean {
    const user = this.user(context);

    return this.isAuthenticated(context)
      && user !== null
      && roles.includes(user.role);
  }

  login(
    request: LoginRequest,
    context: AuthenticationContext = 'TENANT'
  ): Observable<LoginResult> {

    return defer(() => {

      if (
        this.busy(context)
        || this.refreshRequests.has(context)
        || this.isAuthenticated(context)
      ) {
        return this.operationUnavailable();
      }

      if (context === 'TENANT') {
        this.selectionState.set(null);
      }

      const generation = this.generation(context);

      this.updateSession(context, {
        busy: true
      });

      const body = {
        email: request.email.trim(),
        password: request.password,
        ...(context === 'TENANT' && request.tenantId
          ? { tenantId: request.tenantId }
          : {})
      };

      return this.postWithCsrf<LoginResult>(
        `${this.baseUrl(context)}/login`,
        body
      ).pipe(

        tap(response => {

          this.assertCurrentGeneration(
            context,
            generation
          );

          if (!response || typeof response !== 'object') {
            throw new Error(
              'Resposta de autenticação inválida.'
            );
          }

          if (isTenantSelection(response)) {

            if (
              context !== 'TENANT'
              || request.tenantId
              || !this.nonBlank(response.selectionToken)
              || !Array.isArray(response.tenants)
              || response.tenants.length < 2
              || !response.tenants.every(tenant =>
                tenant !== null
                && typeof tenant === 'object'
                && this.nonBlank(tenant.tenantId)
                && this.nonBlank(tenant.name)
                && this.nonBlank(tenant.slug)
                && CONTEXT_ROLES.TENANT.includes(tenant.role)
              )
              || new Set(
                response.tenants.map(
                  tenant => tenant.tenantId.toLowerCase()
                )
              ).size !== response.tenants.length
              || !this.validExpiration(response.expiresAt)
            ) {
              throw new Error(
                'Seleção de estabelecimento inválida.'
              );
            }

            this.selectionState.set(response);
            return;
          }

          this.applySession(
            context,
            response,
            request.tenantId
          );
        }),

        catchError(error => {

          if (
            this.generation(context) === generation
          ) {
            this.clearSession(context);
          }

          return throwError(() => error);
        }),

        finalize(() => {
          this.updateSession(context, {
            busy: false
          });
        })
      );
    });
  }

  selectTenant(
    tenantId: string
  ): Observable<AuthResponse> {

    return defer(() => {

      const context = 'TENANT';
      const selection = this.selectionState();

      if (
        this.busy(context)
        || this.refreshRequests.has(context)
        || this.isAuthenticated(context)
      ) {
        return this.operationUnavailable();
      }

      if (
        !selection
        || !this.validExpiration(selection.expiresAt)
        || !selection.tenants.some(
          tenant => tenant.tenantId === tenantId
        )
      ) {
        this.selectionState.set(null);

        return throwError(() =>
          new Error(
            'Seleção expirada ou estabelecimento inválido.'
          )
        );
      }

      const generation = this.generation(context);

      const request: SelectTenantRequest = {
        selectionToken: selection.selectionToken,
        tenantId
      };

      this.updateSession(context, {
        busy: true
      });

      return this.postWithCsrf<AuthResponse>(
        `${this.baseUrl(context)}/select-tenant`,
        request
      ).pipe(

        tap(response => {

          this.assertCurrentGeneration(
            context,
            generation
          );

          this.applySession(
            context,
            response,
            tenantId
          );

          this.selectionState.set(null);
        }),

        catchError(error => {

          if (
            this.generation(context) === generation
          ) {
            this.clearSession(context);
          }

          return throwError(() => error);
        }),

        finalize(() => {
          this.updateSession(context, {
            busy: false
          });
        })
      );
    });
  }

  cancelTenantSelection(): void {
    if (!this.busy('TENANT')) {
      this.selectionState.set(null);
    }
  }

  refresh(
    context: AuthenticationContext = 'TENANT'
  ): Observable<AuthResponse> {

    return defer(() => {

      const existing =
        this.refreshRequests.get(context);

      if (existing) {
        return existing;
      }

      if (this.busy(context)) {
        return this.operationUnavailable();
      }

      const expectedUser = this.user(context);
      const generation = this.generation(context);

      const request$ = this.postWithCsrf<AuthResponse>(
        `${this.baseUrl(context)}/refresh`,
        null
      ).pipe(

        tap(response => {

          if (
            this.generation(context) !== generation
          ) {
            throw new Error(
              'A sessão foi substituída.'
            );
          }

          if (
            expectedUser
            && (
              response.userId !== expectedUser.userId
              || (response.tenantId ?? null)
              !== expectedUser.tenantId
            )
          ) {
            throw new Error(
              'O contexto da sessão foi alterado.'
            );
          }

          this.applySession(
            context,
            response,
            expectedUser?.tenantId ?? undefined,
            false
          );
        }),

        catchError(error => {

          if (
            this.generation(context) === generation
          ) {
            this.clearSession(context);
          }

          return throwError(() => error);
        }),

        finalize(() => {
          this.refreshRequests.delete(context);
        }),

        shareReplay({
          bufferSize: 1,
          refCount: false
        })
      );

      this.refreshRequests.set(context, request$);

      return request$;
    });
  }

  restoreSession(
    context: AuthenticationContext = 'TENANT'
  ): Observable<boolean> {

    if (this.isAuthenticated(context)) {
      return of(true);
    }

    if (this.status(context) === 'anonymous') {
      return of(false);
    }

    return this.refresh(context).pipe(
      map(() => this.isAuthenticated(context)),
      catchError(() => of(false))
    );
  }

  logout(
    context: AuthenticationContext = 'TENANT'
  ): Observable<void> {

    return defer(() => {

      if (this.busy(context)) {
        return this.operationUnavailable();
      }

      this.updateSession(context, {
        busy: true
      });

      const pending =
        this.refreshRequests.get(context);

      const wait$ = pending
        ? pending.pipe(
          map(() => undefined),
          catchError(() => of(undefined))
        )
        : of(undefined);

      return wait$.pipe(

        tap(() => this.clearSession(context)),

        switchMap(() =>
          this.postWithCsrf<void>(
            `${this.baseUrl(context)}/logout`,
            null
          )
        ),

        finalize(() => {
          this.clearSession(context);

          this.updateSession(context, {
            busy: false
          });
        })
      );
    });
  }

  clearSession(
    context: AuthenticationContext = 'TENANT'
  ): void {

    this.updateSession(context, {
      accessToken: null,
      user: null,
      status: 'anonymous',
      generation: this.generation(context) + 1
    });

    if (context === 'TENANT') {
      this.selectionState.set(null);
    }
  }

  postWithCsrf<T>(
    url: string,
    body: unknown
  ): Observable<T> {

    if (!this.isAllowedCsrfDestination(url)) {

      return throwError(() =>
        new Error(
          'Destino CSRF não autorizado.'
        )
      );
    }

    return this.http.get<CsrfResponse>(
      `${environment.apiUrl}/auth/csrf`,
      {
        withCredentials: true
      }
    ).pipe(

      switchMap(csrf => {

        if (
          !csrf
          || !this.nonBlank(csrf.token)
          || /[\r\n]/.test(csrf.token)
          || typeof csrf.headerName !== 'string'
          || ![
            'x-xsrf-token',
            'x-csrf-token'
          ].includes(csrf.headerName.toLowerCase())
        ) {
          return throwError(() =>
            new Error('Token CSRF inválido.')
          );
        }

        return this.http.post<T>(
          url,
          body,
          {
            headers: new HttpHeaders().set(
              csrf.headerName,
              csrf.token
            ),
            withCredentials: true
          }
        );
      })
    );
  }

  private applySession(
    context: AuthenticationContext,
    response: AuthResponse,
    expectedTenantId?: string,
    newSession = true
  ): void {

    if (!response || typeof response !== 'object') {
      throw new Error(
        'Resposta de autenticação inválida.'
      );
    }

    const tenantId = response.tenantId ?? null;

    if (
      !this.nonBlank(response.accessToken)
      || /\s/.test(response.accessToken)
      || response.tokenType !== 'Bearer'
      || !this.nonBlank(response.userId)
      || !this.nonBlank(response.email)
      || !this.nonBlank(response.fullName)
      || !CONTEXT_ROLES[context].includes(response.role)
      || (
        context !== 'TENANT'
        && response.context !== context
      )
      || (
        response.context !== undefined
        && response.context !== context
      )
      || (
        context === 'TENANT'
          ? !this.nonBlank(tenantId)
          : tenantId !== null
      )
    ) {
      throw new Error(
        'Resposta de autenticação inválida.'
      );
    }

    if (
      expectedTenantId
      && tenantId?.toLowerCase()
      !== expectedTenantId.toLowerCase()
    ) {
      throw new Error(
        'Estabelecimento retornado incorretamente.'
      );
    }

    this.updateSession(context, {

      accessToken: response.accessToken,

      user: {
        userId: response.userId,
        tenantId,
        fullName: response.fullName,
        email: response.email,
        role: response.role,
        context
      },

      status: 'authenticated',

      generation: this.generation(context)
        + (newSession ? 1 : 0)
    });
  }

  private updateSession(
    context: AuthenticationContext,
    changes: Partial<SessionState>
  ): void {

    this.sessions.update(sessions => ({
      ...sessions,
      [context]: {
        ...sessions[context],
        ...changes
      }
    }));
  }

  private baseUrl(
    context: AuthenticationContext
  ): string {

    return environment.apiUrl
      + AUTH_CONTEXT_ROUTES[context].endpoint;
  }

  private createAllowedCsrfDestinations():
    ReadonlySet<string> {

    const allowed = new Set<string>();

    const contexts: AuthenticationContext[] = [
      'PLATFORM',
      'TENANT',
      'CUSTOMER'
    ];

    const authenticationOperations = [
      'login',
      'refresh',
      'logout'
    ];

    for (const context of contexts) {

      const base = this.baseUrl(context);

      for (const operation of authenticationOperations) {

        allowed.add(
          `${base}/${operation}`
        );
      }
    }

    allowed.add(
      `${this.baseUrl('TENANT')}/select-tenant`
    );

    const customerBase =
      this.baseUrl('CUSTOMER');

    const customerAccountOperations = [
      'register',
      'verify-email',
      'resend-verification',
      'forgot-password',
      'reset-password'
    ];

    for (const operation of customerAccountOperations) {

      allowed.add(
        `${customerBase}/${operation}`
      );
    }

    return allowed;
  }

  private isAllowedCsrfDestination(
    url: string
  ): boolean {

    return typeof url === 'string'
      && this.allowedCsrfDestinations.has(url);
  }

  private validExpiration(value: string): boolean {

    if (!this.nonBlank(value)) {
      return false;
    }

    const expiresAt = Date.parse(value);

    return Number.isFinite(expiresAt)
      && expiresAt > Date.now();
  }

  private nonBlank(value: unknown): value is string {

    return typeof value === 'string'
      && value.trim().length > 0;
  }

  private assertCurrentGeneration(
    context: AuthenticationContext,
    generation: number
  ): void {

    if (this.generation(context) !== generation) {
      throw new Error(
        'A sessão foi substituída.'
      );
    }
  }

  private operationUnavailable(): Observable<never> {

    return throwError(() =>
      new Error(
        'Operação de autenticação indisponível.'
      )
    );
  }
}
