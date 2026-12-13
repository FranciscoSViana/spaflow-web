import { TestBed } from '@angular/core/testing';

import { provideHttpClient } from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { vi } from 'vitest';

import { AuthService } from './auth';

import {
  AUTH_CONTEXT_ROUTES,
  AuthenticationContext,
  AuthResponse,
  LoginRequest,
  TenantSelectionResponse
} from '../models/auth';

import { environment } from '../../../../environments/environment';

describe('AuthService', () => {

  let service: AuthService;
  let http: HttpTestingController;

  const api = environment.apiUrl;

  const tenantA = '11111111-1111-4111-8111-111111111111';
  const tenantB = '22222222-2222-4222-8222-222222222222';

  const credentials: LoginRequest = {
    email: 'usuario@example.invalid',
    password: 'TestPassword123!'
  };

  const contexts: readonly AuthenticationContext[] = [
    'PLATFORM',
    'TENANT',
    'CUSTOMER'
  ];

  const responses: Record<AuthenticationContext, AuthResponse> = {

    PLATFORM: {
      accessToken: 'platform-token',
      tokenType: 'Bearer',
      userId: 'platform-user',
      tenantId: null,
      fullName: 'Platform Test',
      email: 'platform@example.invalid',
      role: 'PLATFORM_OWNER',
      context: 'PLATFORM'
    },

    TENANT: {
      accessToken: 'tenant-token',
      tokenType: 'Bearer',
      userId: 'tenant-user',
      tenantId: tenantA,
      fullName: 'Tenant Test',
      email: 'tenant@example.invalid',
      role: 'TENANT_OWNER',
      context: 'TENANT'
    },

    CUSTOMER: {
      accessToken: 'customer-token',
      tokenType: 'Bearer',
      userId: 'customer-user',
      tenantId: null,
      fullName: 'Customer Test',
      email: 'customer@example.invalid',
      role: 'CUSTOMER',
      context: 'CUSTOMER'
    }
  };

  beforeEach(() => {

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function endpoint(
    context: AuthenticationContext,
    operation: string
  ): string {

    return `${api}${AUTH_CONTEXT_ROUTES[context].endpoint}/${operation}`;
  }

  function flushCsrf(
    headerName = 'X-XSRF-TOKEN',
    token = 'csrf-test-token'
  ): void {

    const request = http.expectOne(`${api}/auth/csrf`);

    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);

    request.flush({
      headerName,
      token
    });
  }

  function authenticate(
    context: AuthenticationContext = 'TENANT'
  ): void {

    service.login(credentials, context).subscribe();

    flushCsrf();

    http.expectOne(
      endpoint(context, 'login')
    ).flush(responses[context]);
  }

  function selection(): TenantSelectionResponse {

    return {
      status: 'TENANT_SELECTION_REQUIRED',
      selectionToken: 'selection-test-token',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      tenants: [
        {
          tenantId: tenantA,
          name: 'Spa A',
          slug: 'spa-a',
          role: 'TENANT_OWNER'
        },
        {
          tenantId: tenantB,
          name: 'Spa B',
          slug: 'spa-b',
          role: 'TENANT_OWNER'
        }
      ]
    };
  }

  function beginSelection(
    response = selection()
  ): void {

    service.login(credentials, 'TENANT').subscribe();

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'login')
    ).flush(response);
  }

  const unauthorized = {
    status: 401,
    statusText: 'Unauthorized'
  };

  for (const context of contexts) {

    it(`should initialize ${context} without credentials`, () => {

      expect(service.status(context)).toBe('unknown');
      expect(service.user(context)).toBeNull();
      expect(service.getAccessToken(context)).toBeNull();
      expect(service.isAuthenticated(context)).toBe(false);
      expect(service.busy(context)).toBe(false);
      expect(service.generation(context)).toBe(0);
    });

    it(`should authenticate ${context} using its own endpoint`, () => {

      service.login({
        ...credentials,
        email: ` ${credentials.email} `
      }, context).subscribe();

      expect(service.busy(context)).toBe(true);

      flushCsrf();

      const request = http.expectOne(
        endpoint(context, 'login')
      );

      expect(request.request.method).toBe('POST');

      expect(request.request.body).toEqual(credentials);

      expect(request.request.withCredentials).toBe(true);

      expect(
        request.request.headers.get('X-XSRF-TOKEN')
      ).toBe('csrf-test-token');

      request.flush(responses[context]);

      expect(service.isAuthenticated(context)).toBe(true);
      expect(service.status(context)).toBe('authenticated');

      expect(service.getAccessToken(context))
        .toBe(responses[context].accessToken);

      expect(service.user(context)?.context).toBe(context);

      expect(service.generation(context)).toBe(1);
      expect(service.busy(context)).toBe(false);
    });

    it(`should restore ${context} using its own refresh endpoint`, () => {

      const result = vi.fn();

      service.restoreSession(context).subscribe(result);

      flushCsrf();

      const request = http.expectOne(
        endpoint(context, 'refresh')
      );

      expect(request.request.method).toBe('POST');
      expect(request.request.body).toBeNull();
      expect(request.request.withCredentials).toBe(true);

      request.flush(responses[context]);

      expect(result).toHaveBeenCalledExactlyOnceWith(true);
      expect(service.isAuthenticated(context)).toBe(true);
    });

    it(`should share concurrent ${context} refresh requests`, () => {

      const first = vi.fn();
      const second = vi.fn();

      service.refresh(context).subscribe(first);
      service.refresh(context).subscribe(second);

      flushCsrf();

      http.expectOne(
        endpoint(context, 'refresh')
      ).flush(responses[context]);

      expect(first)
        .toHaveBeenCalledExactlyOnceWith(responses[context]);

      expect(second)
        .toHaveBeenCalledExactlyOnceWith(responses[context]);
    });

    it(`should logout only ${context}`, () => {

      contexts.forEach(authenticate);

      service.logout(context).subscribe();

      flushCsrf();

      const request = http.expectOne(
        endpoint(context, 'logout')
      );

      expect(request.request.method).toBe('POST');
      expect(request.request.withCredentials).toBe(true);

      request.flush(null);

      expect(service.status(context)).toBe('anonymous');
      expect(service.user(context)).toBeNull();
      expect(service.getAccessToken(context)).toBeNull();
      expect(service.busy(context)).toBe(false);

      contexts
        .filter(other => other !== context)
        .forEach(other => {

          expect(service.isAuthenticated(other)).toBe(true);

          expect(service.getAccessToken(other))
            .toBe(responses[other].accessToken);
        });
    });

    it(`should clear only ${context} after refresh failure`, () => {

      contexts.forEach(authenticate);

      const error = vi.fn();

      service.refresh(context).subscribe({ error });

      flushCsrf();

      http.expectOne(
        endpoint(context, 'refresh')
      ).flush({}, unauthorized);

      expect(error).toHaveBeenCalledTimes(1);
      expect(service.status(context)).toBe('anonymous');
      expect(service.getAccessToken(context)).toBeNull();

      contexts
        .filter(other => other !== context)
        .forEach(other => {
          expect(service.isAuthenticated(other)).toBe(true);
        });
    });

    it(`should reject an incompatible role in ${context}`, () => {

      const error = vi.fn();

      const role = context === 'CUSTOMER'
        ? 'PLATFORM_OWNER'
        : 'CUSTOMER';

      service.login(credentials, context).subscribe({ error });

      flushCsrf();

      http.expectOne(
        endpoint(context, 'login')
      ).flush({
        ...responses[context],
        role
      });

      expect(error).toHaveBeenCalledTimes(1);
      expect(service.isAuthenticated(context)).toBe(false);
      expect(service.getAccessToken(context)).toBeNull();
    });

    it(`should reject duplicate login in ${context}`, () => {

      const error = vi.fn();

      service.login(credentials, context).subscribe();

      service.login(credentials, context).subscribe({ error });

      expect(error).toHaveBeenCalledTimes(1);

      flushCsrf();

      http.expectOne(
        endpoint(context, 'login')
      ).flush(responses[context]);

      expect(service.isAuthenticated(context)).toBe(true);
    });
  }

  it('should maintain three independent authenticated sessions', () => {

    contexts.forEach(authenticate);

    for (const context of contexts) {

      expect(service.getAccessToken(context))
        .toBe(responses[context].accessToken);

      expect(service.user(context)?.userId)
        .toBe(responses[context].userId);
    }
  });

  it('should evaluate roles only in the requested context', () => {

    contexts.forEach(authenticate);

    expect(service.hasRole(['PLATFORM_OWNER'], 'PLATFORM'))
      .toBe(true);

    expect(service.hasRole(['PLATFORM_OWNER'], 'TENANT'))
      .toBe(false);

    expect(service.hasRole(['TENANT_OWNER'], 'CUSTOMER'))
      .toBe(false);

    expect(service.hasRole(['CUSTOMER'], 'CUSTOMER'))
      .toBe(true);
  });

  it('should include an explicitly requested tenant', () => {

    service.login({
      ...credentials,
      tenantId: tenantA
    }, 'TENANT').subscribe();

    flushCsrf();

    const request = http.expectOne(
      endpoint('TENANT', 'login')
    );

    expect(request.request.body.tenantId).toBe(tenantA);

    request.flush(responses.TENANT);
  });

  it('should reject a different tenant returned by login', () => {

    const error = vi.fn();

    service.login({
      ...credentials,
      tenantId: tenantA
    }, 'TENANT').subscribe({ error });

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'login')
    ).flush({
      ...responses.TENANT,
      tenantId: tenantB
    });

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.isAuthenticated('TENANT')).toBe(false);
  });

  it('should reject a tenant session without tenant identity', () => {

    const error = vi.fn();

    service.login(credentials, 'TENANT').subscribe({ error });

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'login')
    ).flush({
      ...responses.TENANT,
      tenantId: null
    });

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.user('TENANT')).toBeNull();
  });

  for (const context of ['PLATFORM', 'CUSTOMER'] as const) {

    it(`should reject tenant identity in ${context} response`, () => {

      const error = vi.fn();

      service.login(credentials, context).subscribe({ error });

      flushCsrf();

      http.expectOne(
        endpoint(context, 'login')
      ).flush({
        ...responses[context],
        tenantId: tenantA
      });

      expect(error).toHaveBeenCalledTimes(1);
      expect(service.isAuthenticated(context)).toBe(false);
    });

    it(`should require explicit ${context} response context`, () => {

      const error = vi.fn();

      service.login(credentials, context).subscribe({ error });

      flushCsrf();

      http.expectOne(
        endpoint(context, 'login')
      ).flush({
        ...responses[context],
        context: undefined
      });

      expect(error).toHaveBeenCalledTimes(1);
      expect(service.isAuthenticated(context)).toBe(false);
    });
  }

  it('should preserve compatibility with legacy tenant response', () => {

    service.login(credentials).subscribe();

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'login')
    ).flush({
      ...responses.TENANT,
      context: undefined
    });

    expect(service.isAuthenticated()).toBe(true);
    expect(service.user()?.context).toBe('TENANT');
  });

  it('should reject invalid credentials and release busy state', () => {

    const error = vi.fn();

    service.login(credentials).subscribe({ error });

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'login')
    ).flush({}, unauthorized);

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.status()).toBe('anonymous');
    expect(service.busy()).toBe(false);
    expect(service.getAccessToken()).toBeNull();
  });

  it('should reject invalid CSRF header names', () => {

    const error = vi.fn();

    service.login(credentials).subscribe({ error });

    flushCsrf('Authorization');

    http.expectNone(endpoint('TENANT', 'login'));

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.busy()).toBe(false);
  });

  it('should reject an empty CSRF token', () => {

    const error = vi.fn();

    service.login(credentials).subscribe({ error });

    flushCsrf('X-XSRF-TOKEN', '');

    http.expectNone(endpoint('TENANT', 'login'));

    expect(error).toHaveBeenCalledTimes(1);
  });

  it('should accept the alternative CSRF header', () => {

    service.login(credentials).subscribe();

    flushCsrf('X-CSRF-TOKEN');

    const request = http.expectOne(
      endpoint('TENANT', 'login')
    );

    expect(
      request.request.headers.get('X-CSRF-TOKEN')
    ).toBe('csrf-test-token');

    request.flush(responses.TENANT);
  });

  it('should not login when CSRF retrieval fails', () => {

    const error = vi.fn();

    service.login(credentials).subscribe({ error });

    http.expectOne(`${api}/auth/csrf`).flush({}, {
      status: 503,
      statusText: 'Service Unavailable'
    });

    http.expectNone(endpoint('TENANT', 'login'));

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.busy()).toBe(false);
  });

  it('should reject login while already authenticated', () => {

    authenticate();

    const error = vi.fn();

    service.login(credentials).subscribe({ error });

    http.expectNone(`${api}/auth/csrf`);

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.isAuthenticated()).toBe(true);
  });

  it('should store tenant selection without authenticating', () => {

    const response = selection();

    beginSelection(response);

    expect(service.tenantSelection()).toEqual(response);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.getAccessToken()).toBeNull();
    expect(service.busy()).toBe(false);
  });

  it('should authenticate the selected tenant', () => {

    beginSelection();

    service.selectTenant(tenantB).subscribe();

    flushCsrf();

    const request = http.expectOne(
      endpoint('TENANT', 'select-tenant')
    );

    expect(request.request.body).toEqual({
      selectionToken: 'selection-test-token',
      tenantId: tenantB
    });

    request.flush({
      ...responses.TENANT,
      tenantId: tenantB
    });

    expect(service.user()?.tenantId).toBe(tenantB);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.tenantSelection()).toBeNull();
  });

  it('should reject a tenant not present in selection', () => {

    beginSelection();

    const error = vi.fn();

    service.selectTenant('invalid-tenant').subscribe({ error });

    http.expectNone(`${api}/auth/csrf`);

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.tenantSelection()).toBeNull();
  });

  it('should reject an expired selection response', () => {

    const error = vi.fn();

    service.login(credentials).subscribe({ error });

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'login')
    ).flush({
      ...selection(),
      expiresAt: new Date(Date.now() - 60_000).toISOString()
    });

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.tenantSelection()).toBeNull();
  });

  it('should reject selection containing fewer than two tenants', () => {

    const error = vi.fn();

    const response = selection();

    service.login(credentials).subscribe({ error });

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'login')
    ).flush({
      ...response,
      tenants: [response.tenants[0]]
    });

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.tenantSelection()).toBeNull();
  });

  it('should cancel pending tenant selection', () => {

    beginSelection();

    service.cancelTenantSelection();

    expect(service.tenantSelection()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('should reject selection response for platform login', () => {

    const error = vi.fn();

    service.login(credentials, 'PLATFORM').subscribe({ error });

    flushCsrf();

    http.expectOne(
      endpoint('PLATFORM', 'login')
    ).flush(selection());

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.tenantSelection()).toBeNull();
  });

  it('should reject incorrect tenant after selection', () => {

    beginSelection();

    const error = vi.fn();

    service.selectTenant(tenantB).subscribe({ error });

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'select-tenant')
    ).flush(responses.TENANT);

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.tenantSelection()).toBeNull();
  });

  it('should execute independent refresh requests across contexts', () => {

    contexts.forEach(context => {
      service.refresh(context).subscribe();
    });

    const csrfRequests = http.match(`${api}/auth/csrf`);

    expect(csrfRequests.length).toBe(3);

    csrfRequests.forEach(request => {
      request.flush({
        headerName: 'X-XSRF-TOKEN',
        token: 'csrf-test-token'
      });
    });

    contexts.forEach(context => {

      http.expectOne(
        endpoint(context, 'refresh')
      ).flush(responses[context]);

      expect(service.isAuthenticated(context)).toBe(true);
    });
  });

  it('should preserve generation during successful refresh', () => {

    authenticate();

    const generation = service.generation('TENANT');

    service.refresh().subscribe();

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'refresh')
    ).flush({
      ...responses.TENANT,
      accessToken: 'renewed-tenant-token'
    });

    expect(service.generation('TENANT')).toBe(generation);

    expect(service.getAccessToken())
      .toBe('renewed-tenant-token');
  });

  it('should reject user identity changes during refresh', () => {

    authenticate();

    const error = vi.fn();

    service.refresh().subscribe({ error });

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'refresh')
    ).flush({
      ...responses.TENANT,
      userId: 'another-user'
    });

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.isAuthenticated()).toBe(false);
  });

  it('should reject tenant identity changes during refresh', () => {

    authenticate();

    const error = vi.fn();

    service.refresh().subscribe({ error });

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'refresh')
    ).flush({
      ...responses.TENANT,
      tenantId: tenantB
    });

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.isAuthenticated()).toBe(false);
  });

  it('should reject stale refresh after session invalidation', () => {

    authenticate();

    const error = vi.fn();

    service.refresh().subscribe({ error });

    flushCsrf();

    const pending = http.expectOne(
      endpoint('TENANT', 'refresh')
    );

    service.clearSession('TENANT');

    pending.flush(responses.TENANT);

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.status()).toBe('anonymous');
    expect(service.getAccessToken()).toBeNull();
  });

  it('should not restore an explicitly anonymous session', () => {

    service.clearSession('CUSTOMER');

    const result = vi.fn();

    service.restoreSession('CUSTOMER').subscribe(result);

    http.expectNone(`${api}/auth/csrf`);

    expect(result).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('should reuse an authenticated session without refresh', () => {

    authenticate('PLATFORM');

    const result = vi.fn();

    service.restoreSession('PLATFORM').subscribe(result);

    http.expectNone(`${api}/auth/csrf`);

    expect(result).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('should wait for pending refresh before logout', () => {

    authenticate();

    service.refresh().subscribe();

    flushCsrf();

    const refresh = http.expectOne(
      endpoint('TENANT', 'refresh')
    );

    service.logout().subscribe();

    http.expectNone(`${api}/auth/csrf`);

    expect(service.busy()).toBe(true);

    refresh.flush({
      ...responses.TENANT,
      accessToken: 'renewed-token'
    });

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'logout')
    ).flush(null);

    expect(service.isAuthenticated()).toBe(false);
    expect(service.getAccessToken()).toBeNull();
    expect(service.busy()).toBe(false);
  });

  it('should clear local credentials even when logout fails', () => {

    authenticate();

    const error = vi.fn();

    service.logout().subscribe({ error });

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'logout')
    ).flush({}, {
      status: 503,
      statusText: 'Service Unavailable'
    });

    expect(error).toHaveBeenCalledTimes(1);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.getAccessToken()).toBeNull();
    expect(service.busy()).toBe(false);
  });
});
