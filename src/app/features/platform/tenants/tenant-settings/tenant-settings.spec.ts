import { CommonModule } from '@angular/common';

import {
  HttpErrorResponse
} from '@angular/common/http';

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
  TenantSettingsResponse
} from '../../models/platform-tenant-configuration';

import {
  PlatformTenantConfigurationService
} from '../../services/platform-tenant-configuration';

import { TenantSettings } from './tenant-settings';

describe('TenantSettings', () => {

  const tenantId = '11111111-1111-4111-8111-111111111111';
  const otherId = '22222222-2222-4222-8222-222222222222';

  const settings: TenantSettingsResponse = {
    tenantId,
    publicName: 'Spa da Lu',
    logoUrl: null,
    primaryColor: '#65734B',
    secondaryColor: null,
    whatsappPhone: null,
    contactEmail: null,
    paymentPolicy: 'NONE',
    pendingTtlMinutes: 30
  };

  let fixture: ComponentFixture<TenantSettings>;
  let component: TenantSettings;

  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  let service: {
    getSettings: ReturnType<typeof vi.fn>;
    updateSettings: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {

    params = new BehaviorSubject(
      convertToParamMap({ tenantId })
    );

    service = {
      getSettings: vi.fn().mockReturnValue(of(settings)),
      updateSettings: vi.fn().mockReturnValue(of(settings))
    };

    await TestBed.configureTestingModule({
      declarations: [TenantSettings],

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

    fixture = TestBed.createComponent(TenantSettings);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create component', () => {
    expect(component).toBeTruthy();
  });

  it('should load settings for route tenant', () => {

    expect(service.getSettings)
      .toHaveBeenCalledWith(tenantId);

    expect(component.loaded()).toBe(true);
  });

  it('should populate settings form', () => {

    expect(component.form.controls.publicName.value)
      .toBe('Spa da Lu');

    expect(component.form.controls.pendingTtlMinutes.value)
      .toBe(30);
  });

  it('should convert optional null fields to empty form values', () => {

    expect(component.form.controls.logoUrl.value).toBe('');
    expect(component.form.controls.contactEmail.value).toBe('');
  });

  it('should save settings without tenantId in body', () => {

    component.save();

    const { tenantId: _, ...body } = settings;

    expect(service.updateSettings)
      .toHaveBeenCalledWith(tenantId, body);

    expect(component.success()).toBe(true);
  });

  it('should reject blank public name', () => {

    component.form.controls.publicName.setValue('   ');

    component.save();

    expect(service.updateSettings).not.toHaveBeenCalled();
  });

  it('should reject invalid email', () => {

    component.form.controls.contactEmail.setValue('invalid');

    component.save();

    expect(service.updateSettings).not.toHaveBeenCalled();
  });

  it.each(['red', '#123', '#GGGGGG'])(
    'should reject invalid color: %s',
    color => {

      component.form.controls.primaryColor.setValue(color);

      component.save();

      expect(service.updateSettings).not.toHaveBeenCalled();
    }
  );

  it.each([
    'javascript:alert(1)',
    'http://example.com/logo.png',
    'https://user:password@example.com/logo.png'
  ])('should reject unsafe logo URL: %s', url => {

    component.form.controls.logoUrl.setValue(url);

    component.save();

    expect(service.updateSettings).not.toHaveBeenCalled();
  });

  it.each([4, 1441, 30.5, null])(
    'should reject invalid expiration: %s',
    value => {

      component.form.controls.pendingTtlMinutes.setValue(value);

      component.save();

      expect(service.updateSettings).not.toHaveBeenCalled();
    }
  );

  it('should block duplicate submissions', () => {

    const pending = new Subject<TenantSettingsResponse>();

    service.updateSettings.mockReturnValue(pending);

    component.save();
    component.save();

    expect(service.updateSettings).toHaveBeenCalledOnce();
    expect(component.saving()).toBe(true);
    expect(component.form.disabled).toBe(true);

    pending.next(settings);
    pending.complete();

    expect(component.saving()).toBe(false);
    expect(component.form.enabled).toBe(true);
  });

  it('should handle forbidden update', () => {

    service.updateSettings.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403 }))
    );

    component.save();

    expect(component.error()).toContain('permissão');
    expect(component.success()).toBe(false);
    expect(component.saving()).toBe(false);
  });

  it('should require reload after uncertain update', () => {

    service.updateSettings.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 0 }))
    );

    component.save();
    component.save();

    expect(component.uncertain()).toBe(true);
    expect(service.updateSettings).toHaveBeenCalledOnce();

    component.reload();

    expect(component.uncertain()).toBe(false);
    expect(component.form.enabled).toBe(true);
  });

  it('should discard previous request on route change', () => {

    const pending = new Subject<TenantSettingsResponse>();

    service.updateSettings.mockReturnValue(pending);

    component.save();

    service.getSettings.mockReturnValue(of({
      ...settings,
      tenantId: otherId,
      publicName: 'Outro Spa'
    }));

    params.next(convertToParamMap({ tenantId: otherId }));

    pending.next(settings);

    expect(component.form.controls.publicName.value)
      .toBe('Outro Spa');

    expect(component.success()).toBe(false);
    expect(component.saving()).toBe(false);
  });

  it('should reject invalid route identifier', () => {

    service.getSettings.mockClear();

    params.next(convertToParamMap({ tenantId: 'invalid' }));

    expect(service.getSettings).not.toHaveBeenCalled();
    expect(component.loaded()).toBe(false);
    expect(component.error()).toContain('inválido');
  });

  it('should clear loaded state after failed reload', () => {

    service.getSettings.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 }))
    );

    component.reload();

    expect(component.loaded()).toBe(false);
    expect(component.form.disabled).toBe(true);
    expect(component.error()).toBeTruthy();
  });
});
