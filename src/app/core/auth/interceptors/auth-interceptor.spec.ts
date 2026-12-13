import { TestBed } from '@angular/core/testing';

import {
  HttpClient,
  provideHttpClient,
  withInterceptors
} from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import {
  provideRouter,
  Router
} from '@angular/router';

import { vi } from 'vitest';

import { AuthService } from '../services/auth';

import {
  authInterceptor,
  resolveApiContext
} from './auth-interceptor';

import {
  AUTH_CONTEXT_ROUTES,
  AuthenticationContext,
  AuthResponse
} from '../models/auth';

import { environment } from '../../../../environments/environment';

describe('authInterceptor', () => {

  let http: HttpTestingController;
  let client: HttpClient;
  let auth: AuthService;
  let router: Router;

  const api = environment.apiUrl;

  const unauthorized = {
    status: 401,
    statusText: 'Unauthorized'
  };

  const contexts: readonly AuthenticationContext[] = [
    'PLATFORM',
    'TENANT',
    'CUSTOMER'
  ];

  const protectedUrls: Record<AuthenticationContext, string> = {
    PLATFORM: `${api}/platform/tenants`,
    TENANT: `${api}/customers`,
    CUSTOMER: `${api}/customer/bookings`
  };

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
      tenantId: '11111111-1111-4111-8111-111111111111',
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

        provideRouter([]),

        provideHttpClient(
          withInterceptors([authInterceptor])
        ),

        provideHttpClientTesting()
      ]
    });

    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  function endpoint(
    context: AuthenticationContext,
    operation: string
  ): string {

    return `${api}${AUTH_CONTEXT_ROUTES[context].endpoint}/${operation}`;
  }

  function flushCsrf(): void {

    const request = http.expectOne(`${api}/auth/csrf`);

    expect(
      request.request.headers.has('Authorization')
    ).toBe(false);

    request.flush({
      headerName: 'X-XSRF-TOKEN',
      token: 'csrf-test-token'
    });
  }

  function authenticate(
    context: AuthenticationContext = 'TENANT',
    response = responses[context]
  ): void {

    auth.login({
      email: response.email,
      password: 'TestPassword123!'
    }, context).subscribe();

    flushCsrf();

    const request = http.expectOne(
      endpoint(context, 'login')
    );

    expect(
      request.request.headers.has('Authorization')
    ).toBe(false);

    request.flush(response);
  }

  for (const context of contexts) {

    it(`should resolve ${context} API context`, () => {

      expect(resolveApiContext(protectedUrls[context]))
        .toBe(context);
    });

    it(`should attach only the ${context} access token`, () => {

      contexts.forEach(other => authenticate(other));

      client.get(protectedUrls[context]).subscribe();

      const request = http.expectOne(
        protectedUrls[context]
      );

      expect(
        request.request.headers.get('Authorization')
      ).toBe(`Bearer ${responses[context].accessToken}`);

      request.flush([]);
    });

    it(`should not use another context token for ${context}`, () => {

      contexts
        .filter(other => other !== context)
        .forEach(other => authenticate(other));

      client.get(protectedUrls[context]).subscribe();

      const request = http.expectOne(
        protectedUrls[context]
      );

      expect(
        request.request.headers.has('Authorization')
      ).toBe(false);

      request.flush([]);
    });

    it(`should refresh only ${context} after HTTP 401`, () => {

      contexts.forEach(other => authenticate(other));

      client.get(protectedUrls[context]).subscribe();

      http.expectOne(
        protectedUrls[context]
      ).flush({}, unauthorized);

      flushCsrf();

      const refresh = http.expectOne(
        endpoint(context, 'refresh')
      );

      expect(
        refresh.request.headers.has('Authorization')
      ).toBe(false);

      refresh.flush({
        ...responses[context],
        accessToken: `${context}-renewed-token`
      });

      const retry = http.expectOne(
        protectedUrls[context]
      );

      expect(
        retry.request.headers.get('Authorization')
      ).toBe(`Bearer ${context}-renewed-token`);

      retry.flush([]);

      contexts
        .filter(other => other !== context)
        .forEach(other => {

          expect(auth.getAccessToken(other))
            .toBe(responses[other].accessToken);

          http.expectNone(endpoint(other, 'refresh'));
        });
    });

    it(`should not refresh ${context} after HTTP 403`, () => {

      authenticate(context);

      const error = vi.fn();

      client.get(protectedUrls[context]).subscribe({ error });

      http.expectOne(
        protectedUrls[context]
      ).flush({}, {
        status: 403,
        statusText: 'Forbidden'
      });

      http.expectNone(`${api}/auth/csrf`);

      expect(error).toHaveBeenCalledTimes(1);
      expect(auth.isAuthenticated(context)).toBe(true);
    });

    it(`should redirect only to ${context} login after refresh failure`, () => {

      authenticate(context);

      vi.spyOn(router, 'url', 'get')
        .mockReturnValue(AUTH_CONTEXT_ROUTES[context].home);

      const navigate = vi.spyOn(router, 'navigate')
        .mockResolvedValue(true);

      const error = vi.fn();

      client.get(protectedUrls[context]).subscribe({ error });

      http.expectOne(
        protectedUrls[context]
      ).flush({}, unauthorized);

      flushCsrf();

      http.expectOne(
        endpoint(context, 'refresh')
      ).flush({}, unauthorized);

      expect(navigate).toHaveBeenCalledExactlyOnceWith(
        [AUTH_CONTEXT_ROUTES[context].login],
        { replaceUrl: true }
      );

      expect(error).toHaveBeenCalledTimes(1);
      expect(auth.isAuthenticated(context)).toBe(false);
    });
  }

  const excludedUrls = [

    `${api}/auth/csrf`,
    `${api}/auth/login`,
    `${api}/auth/refresh`,
    `${api}/platform/auth/login`,
    `${api}/platform/auth/refresh`,
    `${api}/customer/auth/login`,
    `${api}/customer/auth/register`,
    `${api}/customer/auth/reset-password`,
    `${api}/public/spa-da-lu/settings`,
    `${api}/public/spa-da-lu/bookings`,

    'https://example.invalid/resource',
    `https://example.invalid${api}/customers`,
    `//example.invalid${api}/customers`,
    `${api}/../customers`,
    `${api}/./customers`,
    `${api}//customers`,
    `${api}/%2e%2e/customers`,
    `${api}/%70latform/tenants`,
    `${api}/platform\\tenants`,
    `${api}0/customers`
  ];

  for (const url of excludedUrls) {

    it(`should exclude credentials from ${url}`, () => {

      contexts.forEach(context => authenticate(context));

      expect(resolveApiContext(url)).toBeNull();

      client.get(url).subscribe();

      const request = http.expectOne(url);

      expect(
        request.request.headers.has('Authorization')
      ).toBe(false);

      request.flush({});
    });
  }

  it('should resolve context independently of query parameters', () => {

    expect(
      resolveApiContext(`${api}/platform/tenants?page=0`)
    ).toBe('PLATFORM');

    expect(
      resolveApiContext(`${api}/customer/bookings?status=CONFIRMED`)
    ).toBe('CUSTOMER');

    expect(
      resolveApiContext(`${api}/customers?name=Maria%20Silva`)
    ).toBe('TENANT');
  });

  it('should preserve explicit public authorization', () => {

    authenticate();

    const url = `${api}/public/spa-da-lu/bookings/test`;

    client.get(url, {
      headers: {
        Authorization: 'Bearer public-access-token'
      }
    }).subscribe();

    const request = http.expectOne(url);

    expect(
      request.request.headers.get('Authorization')
    ).toBe('Bearer public-access-token');

    request.flush({});
  });

  it('should preserve explicit authorization on protected requests', () => {

    authenticate();

    const error = vi.fn();

    client.get(protectedUrls.TENANT, {
      headers: {
        Authorization: 'Bearer explicit-token'
      }
    }).subscribe({ error });

    const request = http.expectOne(protectedUrls.TENANT);

    expect(
      request.request.headers.get('Authorization')
    ).toBe('Bearer explicit-token');

    request.flush({}, unauthorized);

    http.expectNone(`${api}/auth/csrf`);

    expect(error).toHaveBeenCalledTimes(1);
  });

  it('should not refresh anonymous protected requests', () => {

    const error = vi.fn();

    client.get(protectedUrls.TENANT).subscribe({ error });

    http.expectOne(
      protectedUrls.TENANT
    ).flush({}, unauthorized);

    http.expectNone(`${api}/auth/csrf`);

    expect(error).toHaveBeenCalledTimes(1);
  });

  it('should not refresh after server errors', () => {

    authenticate();

    const error = vi.fn();

    client.get(protectedUrls.TENANT).subscribe({ error });

    http.expectOne(
      protectedUrls.TENANT
    ).flush({}, {
      status: 500,
      statusText: 'Internal Server Error'
    });

    http.expectNone(`${api}/auth/csrf`);

    expect(error).toHaveBeenCalledTimes(1);
  });

  it('should preserve method body and idempotency key during retry', () => {

    authenticate();

    const url = `${api}/financial/payments`;

    const body = {
      amount: 180
    };

    client.post(url, body, {
      headers: {
        'Idempotency-Key': 'payment-test-key'
      }
    }).subscribe();

    http.expectOne(url).flush({}, unauthorized);

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'refresh')
    ).flush({
      ...responses.TENANT,
      accessToken: 'renewed-token'
    });

    const retry = http.expectOne(url);

    expect(retry.request.method).toBe('POST');
    expect(retry.request.body).toEqual(body);

    expect(
      retry.request.headers.get('Idempotency-Key')
    ).toBe('payment-test-key');

    expect(
      retry.request.headers.get('Authorization')
    ).toBe('Bearer renewed-token');

    retry.flush({});
  });

  it('should retry an unauthorized request only once', () => {

    authenticate();

    const error = vi.fn();

    client.get(protectedUrls.TENANT).subscribe({ error });

    http.expectOne(
      protectedUrls.TENANT
    ).flush({}, unauthorized);

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'refresh')
    ).flush({
      ...responses.TENANT,
      accessToken: 'renewed-token'
    });

    http.expectOne(
      protectedUrls.TENANT
    ).flush({}, unauthorized);

    http.expectNone(`${api}/auth/csrf`);

    expect(error).toHaveBeenCalledTimes(1);
  });

  it('should share refresh between concurrent unauthorized requests', () => {

    authenticate();

    const firstUrl = `${api}/customers?page=0`;
    const secondUrl = `${api}/customers?page=1`;

    client.get(firstUrl).subscribe();
    client.get(secondUrl).subscribe();

    http.expectOne(firstUrl).flush({}, unauthorized);
    http.expectOne(secondUrl).flush({}, unauthorized);

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'refresh')
    ).flush({
      ...responses.TENANT,
      accessToken: 'shared-renewed-token'
    });

    for (const url of [firstUrl, secondUrl]) {

      const retry = http.expectOne(url);

      expect(
        retry.request.headers.get('Authorization')
      ).toBe('Bearer shared-renewed-token');

      retry.flush([]);
    }
  });

  it('should reuse a token already renewed by another request', () => {

    authenticate();

    const firstUrl = `${api}/customers?page=0`;
    const secondUrl = `${api}/customers?page=1`;

    client.get(firstUrl).subscribe();
    client.get(secondUrl).subscribe();

    const first = http.expectOne(firstUrl);
    const second = http.expectOne(secondUrl);

    first.flush({}, unauthorized);

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'refresh')
    ).flush({
      ...responses.TENANT,
      accessToken: 'renewed-token'
    });

    http.expectOne(firstUrl).flush([]);

    second.flush({}, unauthorized);

    const retry = http.expectOne(secondUrl);

    expect(
      retry.request.headers.get('Authorization')
    ).toBe('Bearer renewed-token');

    http.expectNone(`${api}/auth/csrf`);

    retry.flush([]);
  });

  it('should not retry a request belonging to an invalidated session', () => {

    authenticate();

    const error = vi.fn();

    client.get(protectedUrls.TENANT).subscribe({ error });

    const pending = http.expectOne(protectedUrls.TENANT);

    auth.clearSession('TENANT');

    pending.flush({}, unauthorized);

    http.expectNone(`${api}/auth/csrf`);
    http.expectNone(protectedUrls.TENANT);

    expect(error).toHaveBeenCalledTimes(1);
  });

  it('should not retry an old request after the same user logs in again', () => {

    authenticate();

    const error = vi.fn();

    client.get(protectedUrls.TENANT).subscribe({ error });

    const pending = http.expectOne(protectedUrls.TENANT);

    auth.clearSession('TENANT');

    authenticate('TENANT', {
      ...responses.TENANT,
      accessToken: 'new-session-token'
    });

    pending.flush({}, unauthorized);

    http.expectNone(`${api}/auth/csrf`);
    http.expectNone(protectedUrls.TENANT);

    expect(error).toHaveBeenCalledTimes(1);

    expect(auth.getAccessToken('TENANT'))
      .toBe('new-session-token');
  });

  it('should not retry an old request under a different tenant', () => {

    authenticate();

    const error = vi.fn();

    client.get(protectedUrls.TENANT).subscribe({ error });

    const pending = http.expectOne(protectedUrls.TENANT);

    auth.clearSession('TENANT');

    authenticate('TENANT', {
      ...responses.TENANT,
      tenantId: '22222222-2222-4222-8222-222222222222',
      accessToken: 'another-tenant-token'
    });

    pending.flush({}, unauthorized);

    http.expectNone(`${api}/auth/csrf`);
    http.expectNone(protectedUrls.TENANT);

    expect(error).toHaveBeenCalledTimes(1);
  });

  it('should not refresh while logout is in progress', () => {

    authenticate();

    const error = vi.fn();

    client.get(protectedUrls.TENANT).subscribe({ error });

    const pending = http.expectOne(protectedUrls.TENANT);

    auth.logout('TENANT').subscribe();

    flushCsrf();

    const logout = http.expectOne(
      endpoint('TENANT', 'logout')
    );

    pending.flush({}, unauthorized);

    http.expectNone(`${api}/auth/csrf`);

    expect(error).toHaveBeenCalledTimes(1);

    logout.flush(null);
  });

  it('should not redirect an unrelated active application area', () => {

    authenticate('TENANT');
    authenticate('PLATFORM');

    vi.spyOn(router, 'url', 'get')
      .mockReturnValue('/platform/overview');

    const navigate = vi.spyOn(router, 'navigate')
      .mockResolvedValue(true);

    const error = vi.fn();

    client.get(protectedUrls.TENANT).subscribe({ error });

    http.expectOne(
      protectedUrls.TENANT
    ).flush({}, unauthorized);

    flushCsrf();

    http.expectOne(
      endpoint('TENANT', 'refresh')
    ).flush({}, unauthorized);

    expect(navigate).not.toHaveBeenCalled();

    expect(auth.isAuthenticated('TENANT')).toBe(false);
    expect(auth.isAuthenticated('PLATFORM')).toBe(true);
    expect(error).toHaveBeenCalledTimes(1);
  });
});
