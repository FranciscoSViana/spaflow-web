import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { AUTHENTICATION_CONTEXT } from '../../../../core/auth/context/authentication-context';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS, TenantPermissionCode } from '../../../../core/auth/constants/tenant-permissions.constants';
import { CustomerService } from './customer.service';

describe('CustomerService', () => {
  const url = `${environment.apiUrl}/customers`;
  const id = '11111111-1111-4111-8111-111111111111';
  const dto = { id, recordNumber: '1', fullName: 'Cliente Teste', phone: '11912345678', email: null, notes: null,
    createdAt: '2026-12-18T10:00:00Z', updatedAt: '2026-12-18T10:00:00Z' };
  let service: CustomerService;
  let http: HttpTestingController;
  let granted: TenantPermissionCode[];
  beforeEach(() => {
    granted = [TENANT_PERMISSIONS.CUSTOMERS_READ];
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(), CustomerService,
      { provide: TenantActionAuthorizationService, useValue: { canExecute: (required: readonly TenantPermissionCode[]) => required.every(permission => granted.includes(permission)) } }
    ] });
    service = TestBed.inject(CustomerService); http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('searches by register without tenant parameters', async () => {
    const promise = firstValueFrom(service.list('000001'));
    const request = http.expectOne(req => req.url === url);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('000001');
    expect(request.request.params.keys().sort()).toEqual(['page', 'search', 'size']);
    expect(request.request.context.get(AUTHENTICATION_CONTEXT)).toBe('TENANT');
    request.flush({ content: [dto], number: 0, size: 20, totalElements: 1, totalPages: 1 });
    expect((await promise).content[0].recordNumber).toBe('1');
  });
  it('rejects requests before HTTP without read permission', async () => {
    granted = [];
    await expect(firstValueFrom(service.list())).rejects.toThrow();
    http.expectNone(() => true);
  });
  it('rejects a different customer identity', async () => {
    const promise = firstValueFrom(service.get(id));
    const assertion = expect(promise).rejects.toThrow();
    http.expectOne(url + '/' + id).flush({ ...dto, id: '22222222-2222-4222-8222-222222222222' });
    await assertion;
  });
  it('rejects revoked permissions when the HTTP request completes', async () => {
    const promise = firstValueFrom(service.get(id));
    const assertion = expect(promise).rejects.toThrow();
    const request = http.expectOne(url + '/' + id);
    granted = [];
    request.flush(dto);
    await assertion;
  });
  it('does not allow creation or update with read alone', async () => {
    await expect(firstValueFrom(service.create(dto))).rejects.toThrow();
    await expect(firstValueFrom(service.update(id, dto))).rejects.toThrow();
    http.expectNone(() => true);
  });
  it('creates with only business fields, never register or UUID', async () => {
    granted.push(TENANT_PERMISSIONS.CUSTOMERS_CREATE);
    const promise = firstValueFrom(service.create(dto));
    const request = http.expectOne(url);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ fullName: dto.fullName, phone: dto.phone, email: null, notes: null });
    request.flush(dto, { status: 201, statusText: 'Created' });
    expect((await promise).recordNumber).toBe('1');
  });
  it('updates existing customer through PUT', async () => {
    granted.push(TENANT_PERMISSIONS.CUSTOMERS_UPDATE);
    const promise = firstValueFrom(service.update(id, dto));
    const request = http.expectOne(url + '/' + id);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.recordNumber).toBeUndefined();
    request.flush(dto);
    expect((await promise).id).toBe(id);
  });
  it('rejects invalid customer identity without making an HTTP request', async () => {
    await expect(firstValueFrom(service.get('000001'))).rejects.toThrow();
    http.expectNone(() => true);
  });
});
