import { TestBed } from '@angular/core/testing';

import {
  provideHttpClient
} from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { environment } from '../../../../environments/environment';

import {
  AUTHENTICATION_CONTEXT
} from '../../../core/auth/context/authentication-context';

import {
  BOOKING_POLICY_FIELDS,
  TenantSettingsRequest,
  TenantBookingPolicy,
  TenantDomain,
  normalizeHostname
} from '../models/platform-tenant-configuration';

import {
  PlatformTenantConfigurationService
} from './platform-tenant-configuration';

describe('PlatformTenantConfigurationService', () => {

  const tenantId = '11111111-1111-4111-8111-111111111111';
  const otherId = '22222222-2222-4222-8222-222222222222';

  const base = `${environment.apiUrl}/admin/tenants/${tenantId}`;

  const settings: TenantSettingsRequest = {
    publicName: 'Spa da Lu',
    logoUrl: null,
    primaryColor: '#65734B',
    secondaryColor: null,
    whatsappPhone: null,
    contactEmail: null,
    paymentPolicy: 'NONE',
    pendingTtlMinutes: 30
  };

  const policy: TenantBookingPolicy = {
    minimumBookingNoticeMinutes: 120,
    maximumBookingAdvanceDays: 60,
    minimumCancellationNoticeHours: 12,
    minimumRescheduleNoticeHours: 24,
    maximumFutureBookingsPerCustomer: 3,
    maximumReschedulesPerBooking: 2
  };

  const domain: TenantDomain = {
    id: otherId,
    tenantId,
    hostname: 'spa.example.com',
    primary: false,
    verifiedAt: null,
    createdAt: '2026-12-13T12:00:00Z'
  };

  let service: PlatformTenantConfigurationService;
  let http: HttpTestingController;

  beforeEach(() => {

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(
      PlatformTenantConfigurationService
    );

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should create the service', () => {
    expect(service).toBeTruthy();
  });

  it('should load settings using PLATFORM context', () => {

    const next = vi.fn();

    service.getSettings(tenantId).subscribe(next);

    const request = http.expectOne(`${base}/settings`);

    expect(request.request.method).toBe('GET');

    expect(
      request.request.context.get(AUTHENTICATION_CONTEXT)
    ).toBe('PLATFORM');

    request.flush({ tenantId, ...settings });

    expect(next).toHaveBeenCalledWith({
      tenantId,
      ...settings
    });
  });

  it('should update settings using PLATFORM context', () => {

    service.updateSettings(tenantId, settings).subscribe();

    const request = http.expectOne(`${base}/settings`);

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(settings);

    expect(
      request.request.context.get(AUTHENTICATION_CONTEXT)
    ).toBe('PLATFORM');

    request.flush({ tenantId, ...settings });
  });

  it('should reject settings from another tenant', () => {

    const error = vi.fn();

    service.getSettings(tenantId).subscribe({ error });

    http.expectOne(`${base}/settings`).flush({
      ...settings,
      tenantId: otherId
    });

    expect(error).toHaveBeenCalledOnce();
  });

  it('should reject mismatched update response', () => {

    const error = vi.fn();

    service.updateSettings(tenantId, settings).subscribe({ error });

    http.expectOne(`${base}/settings`).flush({
      ...settings,
      tenantId: otherId
    });

    expect(error).toHaveBeenCalledOnce();
  });

  it('should reject invalid settings response', () => {

    const error = vi.fn();

    service.getSettings(tenantId).subscribe({ error });

    http.expectOne(`${base}/settings`).flush({
      tenantId,
      ...settings,
      paymentPolicy: 'UNKNOWN'
    });

    expect(error).toHaveBeenCalledOnce();
  });

  it('should load booking policy using PLATFORM context', () => {

    const next = vi.fn();

    service.getBookingPolicy(tenantId).subscribe(next);

    const request = http.expectOne(`${base}/booking-policy`);

    expect(request.request.method).toBe('GET');

    expect(
      request.request.context.get(AUTHENTICATION_CONTEXT)
    ).toBe('PLATFORM');

    request.flush(policy);

    expect(next).toHaveBeenCalledWith(policy);
  });

  it('should update booking policy using PLATFORM context', () => {

    service.updateBookingPolicy(tenantId, policy).subscribe();

    const request = http.expectOne(`${base}/booking-policy`);

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(policy);

    expect(
      request.request.context.get(AUTHENTICATION_CONTEXT)
    ).toBe('PLATFORM');

    request.flush(policy);
  });

  it('should reject invalid policy response', () => {

    const error = vi.fn();

    service.getBookingPolicy(tenantId).subscribe({ error });

    http.expectOne(`${base}/booking-policy`).flush({
      ...policy,
      maximumBookingAdvanceDays: 0
    });

    expect(error).toHaveBeenCalledOnce();
  });

  it('should list domains using PLATFORM context', () => {

    const next = vi.fn();

    service.listDomains(tenantId).subscribe(next);

    const request = http.expectOne(`${base}/domains`);

    expect(request.request.method).toBe('GET');

    expect(
      request.request.context.get(AUTHENTICATION_CONTEXT)
    ).toBe('PLATFORM');

    request.flush([domain]);

    expect(next).toHaveBeenCalledWith([domain]);
  });

  it('should register normalized hostname using PLATFORM context', () => {

    const next = vi.fn();

    service.registerDomain(
      tenantId,
      ' SPA.EXAMPLE.COM '
    ).subscribe(next);

    const request = http.expectOne(`${base}/domains`);

    expect(request.request.method).toBe('POST');

    expect(request.request.body).toEqual({
      hostname: 'spa.example.com'
    });

    expect(
      request.request.context.get(AUTHENTICATION_CONTEXT)
    ).toBe('PLATFORM');

    request.flush(domain, {
      status: 201,
      statusText: 'Created'
    });

    expect(next).toHaveBeenCalledWith(domain);
  });

  it('should reject domains belonging to another tenant', () => {

    const error = vi.fn();

    service.listDomains(tenantId).subscribe({ error });

    http.expectOne(`${base}/domains`).flush([
      { ...domain, tenantId: otherId }
    ]);

    expect(error).toHaveBeenCalledOnce();
  });

  it('should reject duplicate domain identifiers', () => {

    const error = vi.fn();

    service.listDomains(tenantId).subscribe({ error });

    http.expectOne(`${base}/domains`).flush([
      domain,
      domain
    ]);

    expect(error).toHaveBeenCalledOnce();
  });

  it('should reject unexpected registered hostname', () => {

    const error = vi.fn();

    service.registerDomain(
      tenantId,
      domain.hostname
    ).subscribe({ error });

    http.expectOne(`${base}/domains`).flush({
      ...domain,
      hostname: 'other.example.com'
    });

    expect(error).toHaveBeenCalledOnce();
  });

  it.each([
    '',
    'invalid',
    '../another-tenant',
    `${tenantId}/settings`,
    `${tenantId}?query=true`
  ])('should reject invalid tenant identifier: %s', id => {

    const error = vi.fn();

    service.getSettings(id).subscribe({ error });
    service.updateSettings(id, settings).subscribe({ error });
    service.getBookingPolicy(id).subscribe({ error });
    service.updateBookingPolicy(id, policy).subscribe({ error });
    service.listDomains(id).subscribe({ error });
    service.registerDomain(id, domain.hostname).subscribe({ error });

    expect(error).toHaveBeenCalledTimes(6);

    http.expectNone(() => true);
  });

  it.each([4, 1441, 30.5, NaN])(
    'should reject invalid expiration: %s',
    pendingTtlMinutes => {

      const error = vi.fn();

      service.updateSettings(tenantId, {
        ...settings,
        pendingTtlMinutes
      }).subscribe({ error });

      expect(error).toHaveBeenCalledOnce();

      http.expectNone(() => true);
    }
  );

  it.each(BOOKING_POLICY_FIELDS)(
    'should reject values outside $key limits',
    field => {

      const error = vi.fn();

      service.updateBookingPolicy(tenantId, {
        ...policy,
        [field.key]: field.min - 1
      }).subscribe({ error });

      service.updateBookingPolicy(tenantId, {
        ...policy,
        [field.key]: field.max + 1
      }).subscribe({ error });

      service.updateBookingPolicy(tenantId, {
        ...policy,
        [field.key]: field.min + 0.5
      }).subscribe({ error });

      expect(error).toHaveBeenCalledTimes(3);

      http.expectNone(() => true);
    }
  );

  it.each([
    'https://spa.example.com',
    'spa.example.com:443',
    'spa.example.com/path',
    '-spa.example.com',
    'spa-.example.com',
    'spa.example.com.',
    'localhost',
    '127.0.0.1',
    'spa.example.com?x=1',
    'spa.example.com#fragment'
  ])('should reject invalid hostname: %s', hostname => {

    const error = vi.fn();

    service.registerDomain(
      tenantId,
      hostname
    ).subscribe({ error });

    expect(error).toHaveBeenCalledOnce();

    http.expectNone(() => true);
  });

  it('should normalize an internationalized hostname', () => {

    expect(normalizeHostname('café.example.com'))
      .toBe('xn--caf-dma.example.com');
  });

  it('should preserve forbidden response without retry', () => {

    const error = vi.fn();

    service.getSettings(tenantId).subscribe({ error });

    http.expectOne(`${base}/settings`).flush(
      {},
      {
        status: 403,
        statusText: 'Forbidden'
      }
    );

    expect(error).toHaveBeenCalledOnce();

    http.expectNone(() => true);
  });

  it('should not retry a failed domain registration', () => {

    const error = vi.fn();

    service.registerDomain(
      tenantId,
      domain.hostname
    ).subscribe({ error });

    http.expectOne(`${base}/domains`).flush(
      {},
      {
        status: 503,
        statusText: 'Service Unavailable'
      }
    );

    expect(error).toHaveBeenCalledOnce();

    http.expectNone(() => true);
  });
});
