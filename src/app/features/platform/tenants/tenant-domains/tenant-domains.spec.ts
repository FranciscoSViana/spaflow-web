import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import { ReactiveFormsModule } from '@angular/forms';

import {
  ActivatedRoute,
  RouterModule,
  convertToParamMap,
  provideRouter
} from '@angular/router';

import {
  BehaviorSubject,
  Subject,
  of,
  throwError
} from 'rxjs';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  TenantDomain
} from '../../models/platform-tenant-configuration';

import {
  PlatformTenantConfigurationService
} from '../../services/platform-tenant-configuration';

import { TenantDomains } from './tenant-domains';

describe('TenantDomains', () => {

  const tenantId = '11111111-1111-4111-8111-111111111111';
  const otherId = '22222222-2222-4222-8222-222222222222';

  const domain: TenantDomain = {
    id: otherId,
    tenantId,
    hostname: 'spa.example.com',
    primary: false,
    verifiedAt: null,
    createdAt: '2026-12-13T12:00:00Z'
  };

  let fixture: ComponentFixture<TenantDomains>;
  let component: TenantDomains;

  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  let service: {
    listDomains: ReturnType<typeof vi.fn>;
    registerDomain: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {

    params = new BehaviorSubject(
      convertToParamMap({ tenantId })
    );

    service = {
      listDomains: vi.fn().mockReturnValue(of([])),
      registerDomain: vi.fn().mockReturnValue(of(domain))
    };

    await TestBed.configureTestingModule({
      declarations: [TenantDomains],

      imports: [
        CommonModule,
        ReactiveFormsModule,
        RouterModule
      ],

      providers: [
        provideRouter([]),

        {
          provide: ActivatedRoute,
          useValue: { paramMap: params.asObservable() }
        },

        {
          provide: PlatformTenantConfigurationService,
          useValue: service
        }
      ],

      errorOnUnknownElements: true,
      errorOnUnknownProperties: true

    }).compileComponents();

    fixture = TestBed.createComponent(TenantDomains);
    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  it('should create component', () => {
    expect(component).toBeTruthy();
  });

  it('should load domains for route tenant', () => {

    expect(service.listDomains)
      .toHaveBeenCalledWith(tenantId);

    expect(component.loaded()).toBe(true);
  });

  it('should display empty state', () => {

    expect(fixture.nativeElement.textContent)
      .toContain('Nenhum domínio cadastrado.');
  });

  it('should register normalized hostname', () => {

    component.form.controls.hostname.setValue(
      ' SPA.EXAMPLE.COM '
    );

    component.register();

    expect(service.registerDomain)
      .toHaveBeenCalledWith(tenantId, 'spa.example.com');

    expect(component.domains()).toEqual([domain]);
    expect(component.success()).toBe(true);
  });

  it('should display unverified domain correctly', () => {

    service.listDomains.mockReturnValue(of([domain]));

    component.reload();

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent)
      .toContain('Não verificado');
  });

  it('should display verified domain correctly', () => {

    service.listDomains.mockReturnValue(of([
      {
        ...domain,
        verifiedAt: '2026-12-13T13:00:00Z'
      }
    ]));

    component.reload();

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent)
      .toContain('Verificado');
  });

  it.each([
    '',
    'localhost',
    'https://spa.example.com',
    'spa.example.com:443',
    'spa.example.com/path',
    '-spa.example.com'
  ])('should reject invalid hostname: %s', hostname => {

    component.form.controls.hostname.setValue(hostname);

    component.register();

    expect(service.registerDomain).not.toHaveBeenCalled();
  });

  it('should prevent duplicate domain registration', () => {

    service.listDomains.mockReturnValue(of([domain]));

    component.reload();

    component.form.controls.hostname.setValue(domain.hostname);

    component.register();

    expect(service.registerDomain).not.toHaveBeenCalled();
    expect(component.error()).toContain('já está cadastrado');
  });

  it('should prevent concurrent registrations', () => {

    const pending = new Subject<TenantDomain>();

    service.registerDomain.mockReturnValue(pending);

    component.form.controls.hostname.setValue(domain.hostname);

    component.register();
    component.register();

    expect(service.registerDomain).toHaveBeenCalledOnce();

    expect(component.saving()).toBe(true);
    expect(component.form.disabled).toBe(true);

    pending.next(domain);
    pending.complete();

    expect(component.saving()).toBe(false);
    expect(component.form.enabled).toBe(true);
  });

  it('should handle domain conflict', () => {

    service.registerDomain.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409 }))
    );

    component.form.controls.hostname.setValue(domain.hostname);

    component.register();

    expect(component.error()).toContain('conflito');
    expect(component.success()).toBe(false);
    expect(component.domains()).toEqual([]);
  });

  it('should handle forbidden registration', () => {

    service.registerDomain.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403 }))
    );

    component.form.controls.hostname.setValue(domain.hostname);

    component.register();

    expect(component.error()).toContain('permissão');
    expect(component.success()).toBe(false);
  });

  it('should require reload after uncertain registration', () => {

    service.registerDomain.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 0 }))
    );

    component.form.controls.hostname.setValue(domain.hostname);

    component.register();
    component.register();

    expect(component.uncertain()).toBe(true);

    expect(service.registerDomain).toHaveBeenCalledOnce();

    component.reload();

    expect(component.uncertain()).toBe(false);
  });

  it('should discard stale registration on route change', () => {

    const pending = new Subject<TenantDomain>();

    service.registerDomain.mockReturnValue(pending);

    component.form.controls.hostname.setValue(domain.hostname);

    component.register();

    params.next(convertToParamMap({ tenantId: otherId }));

    pending.next(domain);

    expect(component.domains()).toEqual([]);
    expect(component.success()).toBe(false);
    expect(component.saving()).toBe(false);
  });

  it('should reject invalid route identifier', () => {

    service.listDomains.mockClear();

    params.next(convertToParamMap({ tenantId: 'invalid' }));

    expect(service.listDomains).not.toHaveBeenCalled();
    expect(component.loaded()).toBe(false);
  });

  it('should clear domains after failed reload', () => {

    service.listDomains.mockReturnValue(of([domain]));

    component.reload();

    service.listDomains.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 }))
    );

    component.reload();

    expect(component.domains()).toEqual([]);
    expect(component.loaded()).toBe(false);
    expect(component.error()).toBeTruthy();
  });
});