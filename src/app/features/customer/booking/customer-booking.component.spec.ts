import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, RouterModule } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicCatalogService } from '../../public/services/public-catalog.service';
import { tenantDate } from '../../public/validators/public-catalog.validator';
import type { PublicSlot } from '../../public/models/public-catalog.model';
import type { CustomerPortalSession } from '../models/customer-portal.model';
import { AuthenticatedCustomerBookingService } from '../services/authenticated-customer-booking.service';
import { CustomerPortalService } from '../services/customer-portal.service';
import { SESSION } from '../tests/customer-portal.fixture';
import { BOOKING_ID,futureSlot,PROFESSIONAL,receiptFor,requestFor,SERVICE,TENANT } from '../tests/authenticated-customer-booking.fixture';
import { CustomerBookingComponent } from './customer-booking.component';

describe('CustomerBookingComponent',()=>{
  let fixture:ComponentFixture<CustomerBookingComponent>,slot:PublicSlot;
  const session=signal<CustomerPortalSession|null>(SESSION);
  const catalog={tenant:vi.fn(),services:vi.fn(),professionals:vi.fn(),slots:vi.fn()};
  const api={create:vi.fn()};
  beforeEach(async()=>{
    vi.resetAllMocks();session.set(SESSION);slot=futureSlot();
    catalog.tenant.mockReturnValue(of(TENANT));catalog.services.mockReturnValue(of([SERVICE]));
    catalog.professionals.mockReturnValue(of([PROFESSIONAL]));catalog.slots.mockReturnValue(of([slot]));
    api.create.mockReturnValue(of(receiptFor(requestFor(slot))));
    await TestBed.configureTestingModule({declarations:[CustomerBookingComponent],imports:[RouterModule],
      providers:[provideRouter([]),
        {provide:CustomerPortalService,useValue:{session:()=>session()}},{provide:PublicCatalogService,useValue:catalog},
        {provide:AuthenticatedCustomerBookingService,useValue:api}],errorOnUnknownElements:true,errorOnUnknownProperties:true}).compileComponents();
    vi.spyOn(TestBed.inject(ActivatedRoute).snapshot,'queryParamMap','get').mockReturnValue(convertToParamMap({spa:TENANT.slug}));
    fixture=TestBed.createComponent(CustomerBookingComponent);fixture.detectChanges();await fixture.whenStable();fixture.detectChanges();
  });
  afterEach(()=>{fixture.destroy();vi.restoreAllMocks();});
  const text=():string=>fixture.nativeElement.textContent as string;
  const button=(label:string):HTMLButtonElement|undefined=>(Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[])
    .find(b=>b.textContent?.trim()===label);
  function select():void {
    const flow=fixture.componentInstance.flow;
    flow.selectService(SERVICE.id);flow.selectProfessional(PROFESSIONAL.id);flow.selectDate(tenantDate(new Date(slot.start),TENANT.timezone));
    flow.search();flow.selectSlot(slot.start);fixture.detectChanges();
  }
  function submit():void {
    const flow=fixture.componentInstance.flow;
    flow.setPhone('+5511999999999');flow.setAccepted(true);fixture.detectChanges();
    button('Solicitar agendamento')!.click();fixture.detectChanges();
  }
  it('loads the selected linked spa and displays catalog labels without visible UUIDs',()=>{
    expect(catalog.tenant).toHaveBeenCalledWith(TENANT.slug);expect(text()).toContain(TENANT.publicName);
    expect(text()).toContain(SERVICE.name);expect(text()).not.toContain(SERVICE.id);
  });
  it('disables submit until review is explicitly accepted and never shows OTP field',()=>{
    select();expect(button('Solicitar agendamento')?.disabled).toBe(true);
    expect(text()).not.toContain('Código de verificação');expect(text()).toContain('Obrigatório no primeiro atendimento');
    expect(api.create).not.toHaveBeenCalled();
  });
  it('submits once via native form and renders the server receipt without UUID',()=>{
    select();submit();expect(api.create).toHaveBeenCalledTimes(1);expect(text()).toContain('Agendamento registrado');
    expect(text()).toContain('Aguardando confirmação');expect(text()).not.toContain(BOOKING_ID);
  });
  it('displays a secure relationship path when required',()=>{
    api.create.mockReturnValue(throwError(()=>new HttpErrorResponse({status:409,error:{code:'CUSTOMER_RELATIONSHIP_REQUIRED'}})));
    select();submit();expect(text()).toContain('vinculação segura');expect(text()).toContain('Ir à minha conta para solicitar vínculo');
  });
  it('exposes only same-request retry on ambiguous failure and guards page unload',()=>{
    api.create.mockReturnValue(throwError(()=>new HttpErrorResponse({status:0})));select();submit();
    expect(button('Repetir a mesma solicitação')).toBeDefined();expect(button('Solicitar agendamento')).toBeUndefined();
    const event=new Event('beforeunload',{cancelable:true}) as BeforeUnloadEvent;
    fixture.componentInstance.beforeUnload(event);expect(event.defaultPrevented).toBe(true);
  });
  it('hides private form and receipt after session disappears',()=>{
    select();submit();session.set(null);fixture.detectChanges();
    expect(text()).toContain('Sua sessão de cliente não está disponível');expect(text()).not.toContain('Valor registrado');
  });
});
