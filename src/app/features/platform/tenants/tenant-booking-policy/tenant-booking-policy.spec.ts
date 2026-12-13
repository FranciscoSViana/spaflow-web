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
  BOOKING_POLICY_FIELDS,
  TenantBookingPolicy as BookingPolicy
} from '../../models/platform-tenant-configuration';

import {
  PlatformTenantConfigurationService
} from '../../services/platform-tenant-configuration';

import {
  TenantBookingPolicy
} from './tenant-booking-policy';

describe('TenantBookingPolicy', () => {

  const tenantId = '11111111-1111-4111-8111-111111111111';
  const otherId = '22222222-2222-4222-8222-222222222222';

  const policy: BookingPolicy = {
    minimumBookingNoticeMinutes: 120,
    maximumBookingAdvanceDays: 60,
    minimumCancellationNoticeHours: 12,
    minimumRescheduleNoticeHours: 24,
    maximumFutureBookingsPerCustomer: 3,
    maximumReschedulesPerBooking: 2
  };

  let fixture: ComponentFixture<TenantBookingPolicy>;
  let component: TenantBookingPolicy;

  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  let service: {
    getBookingPolicy: ReturnType<typeof vi.fn>;
    updateBookingPolicy: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {

    params = new BehaviorSubject(
      convertToParamMap({ tenantId })
    );

    service = {
      getBookingPolicy: vi.fn().mockReturnValue(of(policy)),
      updateBookingPolicy: vi.fn().mockReturnValue(of(policy))
    };

    await TestBed.configureTestingModule({
      declarations: [TenantBookingPolicy],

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

    fixture = TestBed.createComponent(TenantBookingPolicy);
    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  it('should create component', () => {
    expect(component).toBeTruthy();
  });

  it('should load policy for route tenant', () => {

    expect(service.getBookingPolicy)
      .toHaveBeenCalledWith(tenantId);

    expect(component.loaded()).toBe(true);
  });

  it('should populate all six fields', () => {

    expect(component.form.getRawValue()).toEqual(policy);

    expect(component.fields.length).toBe(6);
  });

  it('should save valid policy', () => {

    component.save();

    expect(service.updateBookingPolicy)
      .toHaveBeenCalledWith(tenantId, policy);

    expect(component.success()).toBe(true);
  });

  it.each(BOOKING_POLICY_FIELDS)(
    'should reject invalid values for $key',
    field => {

      const control = component.form.controls[field.key];

      for (const value of [
        field.min - 1,
        field.max + 1,
        field.min + 0.5,
        null
      ]) {

        control.setValue(value);

        component.save();

        expect(control.invalid).toBe(true);
      }

      expect(service.updateBookingPolicy).not.toHaveBeenCalled();
    }
  );

  it.each(BOOKING_POLICY_FIELDS)(
    'should accept boundary values for $key',
    field => {

      const control = component.form.controls[field.key];

      control.setValue(field.min);

      expect(control.valid).toBe(true);

      control.setValue(field.max);

      expect(control.valid).toBe(true);
    }
  );

  it('should block duplicate updates', () => {

    const pending = new Subject<BookingPolicy>();

    service.updateBookingPolicy.mockReturnValue(pending);

    component.save();
    component.save();

    expect(service.updateBookingPolicy).toHaveBeenCalledOnce();

    expect(component.saving()).toBe(true);
    expect(component.form.disabled).toBe(true);

    pending.next(policy);
    pending.complete();

    expect(component.saving()).toBe(false);
    expect(component.form.enabled).toBe(true);
  });

  it('should handle forbidden update', () => {

    service.updateBookingPolicy.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403 }))
    );

    component.save();

    expect(component.error()).toContain('permissão');
    expect(component.success()).toBe(false);
  });

  it('should block repeated update after network failure', () => {

    service.updateBookingPolicy.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 0 }))
    );

    component.save();
    component.save();

    expect(component.uncertain()).toBe(true);

    expect(service.updateBookingPolicy).toHaveBeenCalledOnce();

    component.reload();

    expect(component.uncertain()).toBe(false);
  });

  it('should discard stale update on tenant change', () => {

    const pending = new Subject<BookingPolicy>();

    service.updateBookingPolicy.mockReturnValue(pending);

    component.save();

    service.getBookingPolicy.mockReturnValue(of({
      ...policy,
      maximumBookingAdvanceDays: 90
    }));

    params.next(convertToParamMap({ tenantId: otherId }));

    pending.next(policy);

    expect(component.form.controls.maximumBookingAdvanceDays.value)
      .toBe(90);

    expect(component.success()).toBe(false);
  });

  it('should reject invalid route identifier', () => {

    service.getBookingPolicy.mockClear();

    params.next(convertToParamMap({ tenantId: 'invalid' }));

    expect(service.getBookingPolicy).not.toHaveBeenCalled();
    expect(component.loaded()).toBe(false);
  });

  it('should handle failed reload', () => {

    service.getBookingPolicy.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 }))
    );

    component.reload();

    expect(component.loaded()).toBe(false);
    expect(component.error()).toBeTruthy();
  });
});
