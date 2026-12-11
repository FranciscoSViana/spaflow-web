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

import { provideRouter } from '@angular/router';

import { of } from 'rxjs';

import { AuthService } from '../services/auth';
import { authInterceptor } from './auth-interceptor';

describe('authInterceptor', () => {

  let http: HttpTestingController;
  let client: HttpClient;

  let token: string | null;
  let refreshCount: number;

  beforeEach(() => {

    token = 'original-token';
    refreshCount = 0;

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),

        provideHttpClient(
          withInterceptors([
            authInterceptor
          ])
        ),

        provideHttpClientTesting(),

        {
          provide: AuthService,
          useValue: {

            getAccessToken: () => token,

            isAuthenticated: () => token !== null,

            busy: () => false,

            user: () => ({
              userId: 'user-test',
              tenantId: 'tenant-test'
            }),

            refresh: () => {

              refreshCount++;

              token = 'renewed-token';

              return of({
                accessToken: token
              });
            },

            clearSession: () => {
              token = null;
            }
          }
        }
      ]
    });

    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('should attach bearer token to protected api', () => {

    client.get('/api/v1/customers').subscribe();

    const request = http.expectOne(
      '/api/v1/customers'
    );

    expect(
      request.request.headers.get('Authorization')
    ).toBe('Bearer original-token');

    request.flush([]);
  });

  it('should not attach token to authentication endpoints', () => {

    client.get('/api/v1/auth/csrf').subscribe();

    const request = http.expectOne(
      '/api/v1/auth/csrf'
    );

    expect(
      request.request.headers.has('Authorization')
    ).toBe(false);

    request.flush({});
  });

  it('should not attach token to public endpoints', () => {

    client.get(
      '/api/v1/public/spa-da-lu/settings'
    ).subscribe();

    const request = http.expectOne(
      '/api/v1/public/spa-da-lu/settings'
    );

    expect(
      request.request.headers.has('Authorization')
    ).toBe(false);

    request.flush({});
  });

  it('should preserve explicit public authorization', () => {

    client.get(
      '/api/v1/public/spa-da-lu/bookings/test',
      {
        headers: {
          Authorization: 'Bearer public-token'
        }
      }
    ).subscribe();

    const request = http.expectOne(
      '/api/v1/public/spa-da-lu/bookings/test'
    );

    expect(
      request.request.headers.get('Authorization')
    ).toBe('Bearer public-token');

    request.flush({});
  });

  it('should not expose token to external urls', () => {

    client.get(
      'https://example.invalid/resource'
    ).subscribe();

    const request = http.expectOne(
      'https://example.invalid/resource'
    );

    expect(
      request.request.headers.has('Authorization')
    ).toBe(false);

    request.flush({});
  });

  it('should refresh and retry once after 401', () => {

    client.get('/api/v1/customers').subscribe();

    http.expectOne(
      '/api/v1/customers'
    ).flush(
      {},
      {
        status: 401,
        statusText: 'Unauthorized'
      }
    );

    const retry = http.expectOne(
      '/api/v1/customers'
    );

    expect(
      retry.request.headers.get('Authorization')
    ).toBe('Bearer renewed-token');

    expect(refreshCount).toBe(1);

    retry.flush([]);
  });

  it('should not refresh after 403', () => {

    client.get('/api/v1/customers').subscribe({
      error: () => undefined
    });

    http.expectOne(
      '/api/v1/customers'
    ).flush(
      {},
      {
        status: 403,
        statusText: 'Forbidden'
      }
    );

    expect(refreshCount).toBe(0);
  });

  it('should preserve idempotency key during retry', () => {

    client.post(
      '/api/v1/financial/payments',
      {
        amount: 100
      },
      {
        headers: {
          'Idempotency-Key': 'test-idempotency-key'
        }
      }
    ).subscribe();

    http.expectOne(
      '/api/v1/financial/payments'
    ).flush(
      {},
      {
        status: 401,
        statusText: 'Unauthorized'
      }
    );

    const retry = http.expectOne(
      '/api/v1/financial/payments'
    );

    expect(
      retry.request.headers.get('Idempotency-Key')
    ).toBe('test-idempotency-key');

    expect(
      retry.request.headers.get('Authorization')
    ).toBe('Bearer renewed-token');

    retry.flush({});
  });
});
