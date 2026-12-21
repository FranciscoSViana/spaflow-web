import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomerPortalSession } from '../models/customer-portal.model';
import { CustomerPortalService } from '../services/customer-portal.service';
import { APPROVED, BOOKING, BOOKING_ID, PAYMENT, PAYMENT_ID, PROFILE, REQUEST_ID, SESSION, SPA, TENANT, page } from '../tests/customer-portal.fixture';
import { Dashboard } from './dashboard';

describe('Dashboard',()=>{
  let fixture:ComponentFixture<Dashboard>;
  const session=signal<CustomerPortalSession|null>(SESSION);
  const api={session:()=>session(),profile:vi.fn(),spas:vi.fn(),bookings:vi.fn(),booking:vi.fn(),payments:vi.fn(),
    payment:vi.fn(),linkDetails:vi.fn(),confirmLink:vi.fn()};
  beforeEach(async()=>{
    session.set(SESSION);vi.resetAllMocks();
    api.profile.mockReturnValue(of(PROFILE));api.spas.mockReturnValue(of(page(SPA)));
    api.bookings.mockReturnValue(of(page(BOOKING)));api.booking.mockReturnValue(of(BOOKING));
    api.payments.mockReturnValue(of(page(PAYMENT)));api.payment.mockReturnValue(of(PAYMENT));api.linkDetails.mockReturnValue(of(APPROVED));
    await TestBed.configureTestingModule({declarations:[Dashboard],imports:[RouterModule],
      providers:[provideRouter([]),{provide:CustomerPortalService,useValue:api}],errorOnUnknownElements:true,errorOnUnknownProperties:true}).compileComponents();
    fixture=TestBed.createComponent(Dashboard);fixture.detectChanges();await fixture.whenStable();fixture.detectChanges();
  });
  afterEach(()=>fixture.destroy());
  const text=():string=>fixture.nativeElement.textContent as string;
  const buttons=():HTMLButtonElement[]=>Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
  it('renders actual customer profile instead of placeholders',()=>{
    expect(fixture.componentInstance).toBeTruthy();expect(text()).toContain(PROFILE.fullName);expect(text()).toContain(PROFILE.email);
    expect(text()).toContain('Meus pagamentos');expect(text()).not.toContain(PROFILE.userId);
  });
  it('lets a customer book a new establishment without an existing relationship',()=>{
    expect(fixture.nativeElement.querySelector('a[href="/customer/agendar"]')).not.toBeNull();
  });
  it('renders linked spas with a safe public path and no tenant UUID',()=>{
    fixture.componentInstance.portal.open('spas');fixture.detectChanges();
    expect(text()).toContain(SPA.name);expect(text()).not.toContain(TENANT);
    expect(fixture.nativeElement.querySelector('a[href="/spa/spa-da-lu"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/customer/agendar?spa=spa-da-lu"]')).not.toBeNull();
  });
  it('renders real booking details and a dedicated public management path',()=>{
    const portal=fixture.componentInstance.portal;portal.open('bookings');portal.openBooking(BOOKING_ID);fixture.detectChanges();
    expect(text()).toContain(BOOKING.serviceName);expect(text()).toContain('Gerenciar com código de acesso');
    expect(text()).not.toContain(BOOKING_ID);
    expect(fixture.nativeElement.querySelector('a[href="/spa/spa-da-lu/agendamentos"]')).not.toBeNull();
  });
  it('renders original, refunded and net payment separately',()=>{
    const portal=fixture.componentInstance.portal;portal.open('payments');portal.openPayment(PAYMENT_ID);fixture.detectChanges();
    expect(text()).toContain('Valor original');expect(text()).toContain('Valor estornado');expect(text()).toContain('Valor líquido');
    expect(text()).toContain('160,00');expect(text()).toContain('Estornado parcialmente');expect(text()).not.toContain(PAYMENT_ID);
  });
  it('requires explicit approval before enabling confirmation',()=>{
    const portal=fixture.componentInstance.portal;portal.open('links');portal.setReference(REQUEST_ID);portal.findLink();fixture.detectChanges();
    const confirm=buttons().find(button=>button.textContent?.includes('Confirmar vínculo'));
    expect(confirm?.disabled).toBe(true);portal.setAccepted(true);fixture.detectChanges();expect(confirm?.disabled).toBe(false);
    expect(api.confirmLink).not.toHaveBeenCalled();
  });
  it('removes customer details when authenticated session disappears',()=>{
    fixture.componentInstance.portal.open('payments');fixture.componentInstance.portal.openPayment(PAYMENT_ID);
    session.set(null);fixture.detectChanges();
    expect(text()).not.toContain(PROFILE.email);expect(text()).not.toContain('Valor líquido');
  });
});
