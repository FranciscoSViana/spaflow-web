import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, RouterModule, convertToParamMap, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CustomerDetailsComponent } from './customer-details.component';
import { AuthService } from '../../../../../core/auth/services/auth';
import { CustomerService } from '../../services/customer.service';
import { BookingService } from '../../../bookings/services/booking.service';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS, TenantPermissionCode } from '../../../../../core/auth/constants/tenant-permissions.constants';

describe('CustomerDetailsComponent', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const customer = { id, recordNumber: '23', fullName: 'Cliente de Teste', phone: '11912345678', email: null, notes: null,
    createdAt: '2026-12-18T10:00:00Z', updatedAt: '2026-12-18T10:00:00Z' };
  const allowed = signal(true);
  const owner = signal(false);
  const historyAllowed = signal(false);
  const history = vi.fn(() => of([]));
  const get = vi.fn((_id: string) => of(customer));
  beforeEach(async () => {
    owner.set(false); allowed.set(true); historyAllowed.set(false); get.mockClear(); history.mockClear();
    const paramMap = convertToParamMap({ id });
    await TestBed.configureTestingModule({
      declarations: [CustomerDetailsComponent],
      imports: [CommonModule, RouterModule],
      providers: [provideRouter([]), { provide: ActivatedRoute, useFactory: (router: Router) => ({ paramMap: of(paramMap), snapshot: router.routerState.root.snapshot }), deps: [Router] }]
    }).overrideComponent(CustomerDetailsComponent, { set: { providers: [
      { provide: AuthService, useValue: { hasRole: (roles: readonly string[], context: string) => owner() && roles.includes('TENANT_OWNER') && context === 'TENANT' } },
      { provide: CustomerService, useValue: { get } },
      { provide: BookingService, useValue: { list: history } },
      { provide: TenantActionAuthorizationService, useValue: {
        canRead: () => allowed(),
        canManage: (_read: TenantPermissionCode, other: TenantPermissionCode) => allowed() && other === TENANT_PERMISSIONS.BOOKINGS_READ && historyAllowed()
      } }
    ] } }).compileComponents();
  });
  it('renders customer business identity and no technical UUID', () => {
    const fixture = TestBed.createComponent(CustomerDetailsComponent); fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(text).toContain('000023 — Cliente de Teste');
    expect(text).not.toContain(id);
    expect(text).not.toContain('Editar cliente');
    expect(text).not.toContain('Revisar solicitação de vínculo');
  });
  it('shows review only to an authorized owner', () => {
    owner.set(true);
    const fixture = TestBed.createComponent(CustomerDetailsComponent); fixture.detectChanges();
    const anchor = (fixture.nativeElement as HTMLElement).querySelector('a[href$="/link-review"]');
    expect(anchor?.textContent).toContain('Revisar solicitação de vínculo');
    allowed.set(false); fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Revisar solicitação de vínculo');
  });
  it('does not query booking history without permission', () => {
    const fixture = TestBed.createComponent(CustomerDetailsComponent); fixture.detectChanges();
    fixture.componentInstance.loadHistory();
    expect(history).not.toHaveBeenCalled();
  });
  it('queries only the selected customer with bookings read permission', () => {
    historyAllowed.set(true);
    const fixture = TestBed.createComponent(CustomerDetailsComponent); fixture.detectChanges();
    fixture.componentInstance.loadHistory(); fixture.detectChanges();
    expect(history).toHaveBeenCalledWith({ customerId: id });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nenhum agendamento encontrado');
  });
});
