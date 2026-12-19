import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { NEVER } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CustomersModule } from '../../customers.module';
import { CustomerFormComponent } from './customer-form.component';
import { CustomerService } from '../../services/customer.service';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { CustomerRequest } from '../../requests/customer.request';

describe('CustomerFormComponent', () => {
  const allowed = signal(true);
  const create = vi.fn((_request: CustomerRequest) => NEVER);
  beforeEach(async () => {
    allowed.set(true); create.mockClear();
    await TestBed.configureTestingModule({ imports: [CustomersModule], providers: [provideRouter([])] })
      .overrideComponent(CustomerFormComponent, { set: { providers: [
        { provide: CustomerService, useValue: { create } },
        { provide: TenantActionAuthorizationService, useValue: { canManage: () => allowed() } }
      ] } }).compileComponents();
  });
  it('does not submit an invalid form', () => {
    const fixture = TestBed.createComponent(CustomerFormComponent); fixture.detectChanges();
    fixture.componentInstance.save();
    expect(create).not.toHaveBeenCalled();
  });
  it('submits only business fields and blocks concurrent clicks', () => {
    const fixture = TestBed.createComponent(CustomerFormComponent); fixture.detectChanges();
    const component = fixture.componentInstance;
    component.form.setValue({ fullName: 'Teste Cliente', phone: '(11) 91234-5678', email: '', notes: '' });
    component.save(); component.save();
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({ fullName: 'Teste Cliente', phone: '11912345678', email: null, notes: null });
  });
  it('blocks submission after permission revocation', () => {
    const fixture = TestBed.createComponent(CustomerFormComponent); fixture.detectChanges();
    const component = fixture.componentInstance;
    component.form.setValue({ fullName: 'Teste Cliente', phone: '11912345678', email: '', notes: '' });
    allowed.set(false); component.save(); fixture.detectChanges();
    expect(create).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).querySelector('form')).toBeNull();
  });
});
