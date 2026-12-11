import { TestBed } from '@angular/core/testing';

import { provideHttpClient } from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { AuthService } from './auth';

import {
  AuthResponse,
  LoginRequest
} from '../models/auth';

describe('AuthService', () => {

  let service: AuthService;
  let http: HttpTestingController;

  const baseUrl = '/api/v1/auth';

  const loginRequest: LoginRequest = {
    email: 'usuario@example.invalid',
    password: 'test-password',
    tenantId: '4bd0b28a-90ca-477c-ab4f-db72653fc79a'
  };

  const response: AuthResponse = {
    accessToken: 'test-access-token',
    tokenType: 'Bearer',
    userId: 'user-test',
    tenantId: loginRequest.tenantId,
    fullName: 'Usuario Teste',
    email: loginRequest.email,
    role: 'TENANT_OWNER'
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

  function flushCsrf(): void {

    const request = http.expectOne(
      `${baseUrl}/csrf`
    );

    expect(request.request.method).toBe('GET');

    request.flush({
      headerName: 'X-XSRF-TOKEN',
      token: 'test-csrf'
    });
  }

  function authenticate(): void {

    service.login(loginRequest).subscribe();

    flushCsrf();

    http.expectOne(
      `${baseUrl}/login`
    ).flush(response);
  }

  it('should start without an access token', () => {

    expect(service.getAccessToken()).toBeNull();

    expect(service.isAuthenticated()).toBe(false);

    expect(service.status()).toBe('unknown');
  });

  it('should obtain csrf before login', () => {

    service.login(loginRequest).subscribe();

    flushCsrf();

    const request = http.expectOne(
      `${baseUrl}/login`
    );

    expect(request.request.method).toBe('POST');

    expect(request.request.body).toEqual(loginRequest);

    expect(
      request.request.headers.get('X-XSRF-TOKEN')
    ).toBe('test-csrf');

    expect(request.request.withCredentials).toBe(true);

    request.flush(response);

    expect(service.isAuthenticated()).toBe(true);

    expect(service.getAccessToken())
      .toBe(response.accessToken);

    expect(service.user()?.tenantId)
      .toBe(loginRequest.tenantId);
  });

  it('should reject a different tenant in login response', () => {

    let rejected = false;

    service.login(loginRequest).subscribe({
      error: () => {
        rejected = true;
      }
    });

    flushCsrf();

    http.expectOne(
      `${baseUrl}/login`
    ).flush({
      ...response,
      tenantId: 'another-tenant'
    });

    expect(rejected).toBe(true);

    expect(service.isAuthenticated()).toBe(false);

    expect(service.getAccessToken()).toBeNull();
  });

  it('should clear state after invalid credentials', () => {

    service.login(loginRequest).subscribe({
      error: () => undefined
    });

    flushCsrf();

    http.expectOne(
      `${baseUrl}/login`
    ).flush(
      {},
      {
        status: 401,
        statusText: 'Unauthorized'
      }
    );

    expect(service.isAuthenticated()).toBe(false);

    expect(service.user()).toBeNull();

    expect(service.busy()).toBe(false);
  });

  it('should restore session using refresh cookie', () => {

    let restored = false;

    service.restoreSession().subscribe(value => {
      restored = value;
    });

    flushCsrf();

    const request = http.expectOne(
      `${baseUrl}/refresh`
    );

    expect(request.request.method).toBe('POST');

    expect(request.request.withCredentials).toBe(true);

    request.flush(response);

    expect(restored).toBe(true);

    expect(service.isAuthenticated()).toBe(true);
  });

  it('should share concurrent refresh requests', () => {

    const tokens: string[] = [];

    service.refresh().subscribe(value => {
      tokens.push(value.accessToken);
    });

    service.refresh().subscribe(value => {
      tokens.push(value.accessToken);
    });

    flushCsrf();

    http.expectOne(
      `${baseUrl}/refresh`
    ).flush(response);

    expect(tokens).toEqual([
      response.accessToken,
      response.accessToken
    ]);
  });

  it('should clear session when refresh fails', () => {

    authenticate();

    service.refresh().subscribe({
      error: () => undefined
    });

    flushCsrf();

    http.expectOne(
      `${baseUrl}/refresh`
    ).flush(
      {},
      {
        status: 401,
        statusText: 'Unauthorized'
      }
    );

    expect(service.isAuthenticated()).toBe(false);

    expect(service.getAccessToken()).toBeNull();
  });

  it('should reject tenant changes during refresh', () => {

    authenticate();

    let rejected = false;

    service.refresh().subscribe({
      error: () => {
        rejected = true;
      }
    });

    flushCsrf();

    http.expectOne(
      `${baseUrl}/refresh`
    ).flush({
      ...response,
      tenantId: 'another-tenant'
    });

    expect(rejected).toBe(true);

    expect(service.isAuthenticated()).toBe(false);
  });

  it('should revoke session on logout', () => {

    authenticate();

    service.logout().subscribe();

    flushCsrf();

    const request = http.expectOne(
      `${baseUrl}/logout`
    );

    expect(request.request.method).toBe('POST');

    expect(request.request.withCredentials).toBe(true);

    request.flush(null);

    expect(service.isAuthenticated()).toBe(false);

    expect(service.user()).toBeNull();

    expect(service.getAccessToken()).toBeNull();
  });

  it('should clear local session even when logout fails', () => {

    authenticate();

    service.logout().subscribe({
      error: () => undefined
    });

    flushCsrf();

    http.expectOne(
      `${baseUrl}/logout`
    ).flush(
      {},
      {
        status: 503,
        statusText: 'Service Unavailable'
      }
    );

    expect(service.isAuthenticated()).toBe(false);

    expect(service.getAccessToken()).toBeNull();
  });

  it('should check roles against authenticated identity', () => {

    authenticate();

    expect(service.hasRole(['TENANT_OWNER']))
      .toBe(true);

    expect(service.hasRole(['PLATFORM_OWNER']))
      .toBe(false);
  });
});
