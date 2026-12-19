import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CustomersModule } from '../../customers.module';
import { CustomerListComponent } from './customer-list.component';
import { CustomerService } from '../../services/customer.service';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';

describe('CustomerListComponent', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const customer = { id, recordNumber: '23', fullName: 'Cliente de Teste', phone: '11912345678', email: null, notes: null,
    createdAt: '2026-12-18T10:00:00Z', updatedAt: '2026-12-18T10:00:00Z' };
  const allowed = signal(true);
  const canCreate = signal(false);
  const list = vi.fn(() => of({ content: [customer], number: 0, size: 20, totalElements: 1, totalPages: 1 }));
  beforeEach(async () => {
    allowed.set(true); canCreate.set(false); list.mockClear();
    await TestBed.configureTestingModule({ imports: [CustomersModule], providers: [provideRouter([])] })
      .overrideComponent(CustomerListComponent, { set: { providers: [
        { provide: CustomerService, useValue: { list } },
        { provide: TenantActionAuthorizationService, useValue: { canRead: () => allowed(), canManage: () => allowed() && canCreate() } }
      ] } }).compileComponents();
  });
  it('renders register and name, not UUID as text', () => {
    const fixture = TestBed.createComponent(CustomerListComponent); fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(text).toContain('000023 — Cliente de Teste');
    expect(text).not.toContain(id);
    expect(text).not.toContain('Novo cliente');
  });
  it('shows creation only if permitted', () => {
    canCreate.set(true);
    const fixture = TestBed.createComponent(CustomerListComponent); fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Novo cliente');
  });
  it('removes visible customer information after revocation', () => {
    const fixture = TestBed.createComponent(CustomerListComponent); fixture.detectChanges();
    allowed.set(false); fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(customer.fullName);
  });
  it('does not query without permission', () => {
    allowed.set(false);
    const fixture = TestBed.createComponent(CustomerListComponent); fixture.detectChanges();
    expect(list).not.toHaveBeenCalled();
  });
});
