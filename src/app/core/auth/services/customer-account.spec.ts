import { TestBed } from '@angular/core/testing';

import {
  firstValueFrom,
  of,
  throwError
} from 'rxjs';

import { vi } from 'vitest';

import {
  CustomerAccountService
} from './customer-account';

import { AuthService } from './auth';

import {
  environment
} from '../../../../environments/environment';

describe('CustomerAccountService', () => {

  let service: CustomerAccountService;

  const postWithCsrf = vi.fn(
    (_url: string, _body: unknown) =>
      of(undefined)
  );

  const clearSession = vi.fn();

  const baseUrl =
    `${environment.apiUrl}/customer/auth`;

  beforeEach(() => {

    postWithCsrf.mockReset();
    postWithCsrf.mockReturnValue(of(undefined));

    clearSession.mockReset();

    TestBed.configureTestingModule({

      providers: [
        CustomerAccountService,
        {
          provide: AuthService,
          useValue: {
            postWithCsrf,
            clearSession
          }
        }
      ]
    });

    service = TestBed.inject(
      CustomerAccountService
    );
  });

  it('should create customer account service', () => {

    expect(service).toBeTruthy();
  });

  it('should register customer using CSRF protection',
    async () => {

      const request = {
        fullName: 'Cliente Teste',
        email: 'cliente@example.invalid',
        password: 'SecurePassword123!'
      };

      await firstValueFrom(
        service.register(request)
      );

      expect(postWithCsrf)
        .toHaveBeenCalledExactlyOnceWith(
          `${baseUrl}/register`,
          request
        );
    }
  );

  it('should verify customer email using CSRF protection',
    async () => {

      const request = {
        token: 'verification-test-token',
        password: 'SecurePassword123!'
      };

      await firstValueFrom(
        service.verifyEmail(request)
      );

      expect(postWithCsrf)
        .toHaveBeenCalledExactlyOnceWith(
          `${baseUrl}/verify-email`,
          request
        );
    }
  );

  it('should resend verification using CSRF protection',
    async () => {

      const request = {
        email: 'cliente@example.invalid'
      };

      await firstValueFrom(
        service.resendVerification(request)
      );

      expect(postWithCsrf)
        .toHaveBeenCalledExactlyOnceWith(
          `${baseUrl}/resend-verification`,
          request
        );
    }
  );

  it('should request password recovery using CSRF protection',
    async () => {

      const request = {
        email: 'cliente@example.invalid'
      };

      await firstValueFrom(
        service.forgotPassword(request)
      );

      expect(postWithCsrf)
        .toHaveBeenCalledExactlyOnceWith(
          `${baseUrl}/forgot-password`,
          request
        );
    }
  );

  it('should reset customer password using CSRF protection',
    async () => {

      const request = {
        token: 'password-reset-test-token',
        password: 'NewSecurePassword123!'
      };

      await firstValueFrom(
        service.resetPassword(request)
      );

      expect(postWithCsrf)
        .toHaveBeenCalledExactlyOnceWith(
          `${baseUrl}/reset-password`,
          request
        );
    }
  );

  it('should clear customer session after successful password reset',
    async () => {

      await firstValueFrom(
        service.resetPassword({
          token: 'password-reset-test-token',
          password: 'NewSecurePassword123!'
        })
      );

      expect(clearSession)
        .toHaveBeenCalledExactlyOnceWith(
          'CUSTOMER'
        );
    }
  );

  it('should preserve administrative sessions after customer password reset',
    async () => {

      await firstValueFrom(
        service.resetPassword({
          token: 'password-reset-test-token',
          password: 'NewSecurePassword123!'
        })
      );

      expect(clearSession)
        .not.toHaveBeenCalledWith('TENANT');

      expect(clearSession)
        .not.toHaveBeenCalledWith('PLATFORM');

      expect(clearSession)
        .toHaveBeenCalledTimes(1);
    }
  );

  it('should not clear session when password reset fails',
    async () => {

      const error = new Error(
        'Invalid password reset token'
      );

      postWithCsrf.mockReturnValueOnce(
        throwError(() => error)
      );

      await expect(
        firstValueFrom(
          service.resetPassword({
            token: 'invalid-test-token',
            password: 'NewSecurePassword123!'
          })
        )
      ).rejects.toBe(error);

      expect(clearSession)
        .not.toHaveBeenCalled();
    }
  );

  it('should propagate registration errors',
    async () => {

      const error = new Error(
        'Registration unavailable'
      );

      postWithCsrf.mockReturnValueOnce(
        throwError(() => error)
      );

      await expect(
        firstValueFrom(
          service.register({
            fullName: 'Cliente Teste',
            email: 'cliente@example.invalid',
            password: 'SecurePassword123!'
          })
        )
      ).rejects.toBe(error);

      expect(clearSession)
        .not.toHaveBeenCalled();
    }
  );
});
