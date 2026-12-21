import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { environment } from '../../../../../environments/environment';
import { AUTHENTICATION_CONTEXT } from '../../../../core/auth/context/authentication-context';
import { AuthService } from '../../../../core/auth/services/auth';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { CustomerLinkReviewService } from './customer-link-review.service';

describe('CustomerLinkReviewService', () => {
  const reference = '11111111-1111-4111-8111-111111111111', tenantId = '22222222-2222-4222-8222-222222222222';
  const customerId = '33333333-3333-4333-8333-333333333333', userId = '44444444-4444-4444-8444-444444444444';
  const url = `${environment.apiUrl}/customers/link-requests/${reference}`;
  const pending = { requestId: reference, tenantId, status: 'PENDING', createdAt: '2026-12-20T12:00:00Z', expiresAt: '2026-12-20T13:00:00Z', reviewedAt: null };
  let service: CustomerLinkReviewService, http: HttpTestingController;
  let owner: boolean, permitted: boolean, generation: number;
  beforeEach(() => {
    owner = true; permitted = true; generation = 1;
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), CustomerLinkReviewService,
      { provide: AuthService, useValue: { hasRole: (roles: readonly string[], context: string) => owner && roles.includes('TENANT_OWNER') && context === 'TENANT',
        user: () => ({ userId, tenantId, context: 'TENANT' }), generation: () => generation } },
      { provide: TenantActionAuthorizationService, useValue: { canRead: () => permitted } }
    ] });
    service = TestBed.inject(CustomerLinkReviewService); http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('uses the tenant context and reads the exact reference', async () => {
    const result = firstValueFrom(service.find(reference));
    const request = http.expectOne(url); expect(request.request.method).toBe('GET');
    expect(request.request.context.get(AUTHENTICATION_CONTEXT)).toBe('TENANT');
    expect(request.request.params.keys()).toEqual([]); request.flush(pending);
    expect(await result).toEqual(pending);
  });
  it('approves with only the selected customer ID', async () => {
    const result = firstValueFrom(service.approve(reference, customerId));
    const request = http.expectOne(url + '/approve');
    expect(request.request.method).toBe('POST'); expect(request.request.body).toEqual({ customerId });
    expect(request.request.context.get(AUTHENTICATION_CONTEXT)).toBe('TENANT');
    request.flush({ ...pending, status: 'APPROVED', reviewedAt: '2026-12-20T12:30:00Z' });
    expect((await result).status).toBe('APPROVED');
  });
  it('rejects without body and requires HTTP 204', async () => {
    const result = firstValueFrom(service.reject(reference));
    const request = http.expectOne(url + '/reject');
    expect(request.request.method).toBe('POST'); expect(request.request.body).toBeNull();
    expect(request.request.context.get(AUTHENTICATION_CONTEXT)).toBe('TENANT');
    request.flush(null, { status: 204, statusText: 'No Content' }); await result;
  });
  it('does not send requests for a non-owner', async () => {
    owner = false;
    await expect(firstValueFrom(service.find(reference))).rejects.toThrow();
    await expect(firstValueFrom(service.approve(reference, customerId))).rejects.toThrow();
    await expect(firstValueFrom(service.reject(reference))).rejects.toThrow(); http.expectNone(() => true);
  });
  it('does not send requests without read permission or valid identity', async () => {
    permitted = false; await expect(firstValueFrom(service.find(reference))).rejects.toThrow();
    permitted = true; await expect(firstValueFrom(service.approve(reference, '000001'))).rejects.toThrow();
    await expect(firstValueFrom(service.reject('bad'))).rejects.toThrow(); http.expectNone(() => true);
  });
  it('rejects a cross-tenant response', async () => {
    const result = firstValueFrom(service.find(reference)); const assertion = expect(result).rejects.toThrow();
    http.expectOne(url).flush({ ...pending, tenantId: customerId }); await assertion;
  });
  it('rejects a response from a superseded session', async () => {
    const result = firstValueFrom(service.find(reference)); const assertion = expect(result).rejects.toThrow();
    const request = http.expectOne(url); generation++; request.flush(pending); await assertion;
  });
  it('rejects approval without confirmed status', async () => {
    const result = firstValueFrom(service.approve(reference, customerId)); const assertion = expect(result).rejects.toThrow();
    http.expectOne(url + '/approve').flush(pending); await assertion;
  });
  it('rejects unexpected rejection response', async () => {
    const result = firstValueFrom(service.reject(reference)); const assertion = expect(result).rejects.toThrow();
    http.expectOne(url + '/reject').flush({ status: 'REJECTED' }); await assertion;
  });
});
