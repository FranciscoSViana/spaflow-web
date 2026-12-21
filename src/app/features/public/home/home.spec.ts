import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Home } from './home';
import { PublicProfessional, PublicSlot } from '../models/public-catalog.model';
import { PublicBookingService } from '../services/public-booking.service';
import { PublicCatalogService } from '../services/public-catalog.service';
import { OTHER_SERVICE_ID, PROFESSIONAL, PROFESSIONAL_ID, SERVICE, SERVICE_ID, TENANT } from '../tests/public-catalog.fixture';

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let component: Home;
  let route: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  const api = { tenant:vi.fn(), services:vi.fn(), professionals:vi.fn(), slots:vi.fn() };
  beforeEach(async () => {
    vi.resetAllMocks();
    route = new BehaviorSubject(convertToParamMap({slug:TENANT.slug}));
    api.tenant.mockReturnValue(of(TENANT));
    api.services.mockReturnValue(of([SERVICE,{...SERVICE,id:OTHER_SERVICE_ID,name:'Outro serviço'}]));
    api.professionals.mockReturnValue(of([PROFESSIONAL]));
    api.slots.mockReturnValue(of([]));
    await TestBed.configureTestingModule({declarations:[Home],providers:[
      {provide:ActivatedRoute,useValue:{paramMap:route}},
      {provide:PublicCatalogService,useValue:api},
      {provide:PublicBookingService,useValue:{}}
    ]}).compileComponents();
    fixture=TestBed.createComponent(Home);
    component=fixture.componentInstance;
    fixture.detectChanges();
  });
  const text = ():string => fixture.nativeElement.textContent as string;
  function choose():void {component.selectService(SERVICE_ID);component.selectProfessional(PROFESSIONAL_ID);}
  it('should create', () => expect(component).toBeTruthy());
  it('renders tenant, service name and price without displaying UUIDs', () => {
    expect(text()).toContain(TENANT.publicName);expect(text()).toContain(SERVICE.name);
    expect(text()).toContain('180,00');expect(text()).not.toContain(SERVICE_ID);
    expect(api.tenant).toHaveBeenCalledWith(TENANT.slug);
  });
  it('requests professionals only for the selected service', () => {
    component.selectService(SERVICE_ID);fixture.detectChanges();
    expect(api.professionals).toHaveBeenCalledWith(TENANT.slug,SERVICE_ID);
    expect(text()).toContain(PROFESSIONAL.fullName);
  });
  it('queries the selected service professional and tenant local date', () => {
    choose();component.search();
    expect(api.slots).toHaveBeenCalledWith(TENANT.slug,SERVICE_ID,PROFESSIONAL_ID,component.date(),TENANT.timezone);
  });
  it('renders slots and clears results when the date changes', () => {
    choose();
    const date=component.date();
    api.slots.mockReturnValue(of([{start:date+'T09:00:00-03:00',end:date+'T10:00:00-03:00'}]));
    component.search();fixture.detectChanges();expect(text()).toContain('09:00');
    component.selectDate('');fixture.detectChanges();expect(component.slots()).toEqual([]);
  });
  it('rejects an invalid date before a query', () => {
    choose();component.selectDate('2026-02-30');component.search();fixture.detectChanges();
    expect(api.slots).not.toHaveBeenCalled();expect(text()).toContain('Informe uma data válida');
  });
  it('ignores unknown service and professional selections', () => {
    component.selectService('invalid');component.selectProfessional(PROFESSIONAL_ID);component.search();
    expect(api.professionals).not.toHaveBeenCalled();expect(api.slots).not.toHaveBeenCalled();
  });
  it('cancels a stale professional response on service change', () => {
    const old=new Subject<readonly PublicProfessional[]>();
    api.professionals.mockReturnValueOnce(old).mockReturnValueOnce(of([]));
    component.selectService(SERVICE_ID);component.selectService(OTHER_SERVICE_ID);
    old.next([PROFESSIONAL]);expect(component.professionals()).toEqual([]);
  });
  it('cancels a stale availability response on tenant change', () => {
    const old=new Subject<readonly PublicSlot[]>();api.slots.mockReturnValueOnce(old);
    choose();component.search();
    api.tenant.mockReturnValue(of({...TENANT,slug:'other',publicName:'Outro spa'}));
    api.services.mockReturnValue(of([]));
    route.next(convertToParamMap({slug:'other'}));
    old.next([{start:'2026-12-19T09:00:00-03:00',end:'2026-12-19T10:00:00-03:00'}]);
    fixture.detectChanges();expect(component.slots()).toEqual([]);expect(text()).toContain('Outro spa');expect(text()).not.toContain(SERVICE.name);
  });
  it('shows empty availability without creating a booking', () => {
    choose();component.search();fixture.detectChanges();expect(text()).toContain('Nenhum horário disponível');
  });
  it('handles HTTP errors with a generic message', () => {
    api.tenant.mockReturnValue(throwError(()=>new Error('internal details')));
    component.load();fixture.detectChanges();expect(text()).toContain('Não foi possível consultar');expect(text()).not.toContain('internal details');
  });
  it('opens a booking only from a returned future slot', () => {
    choose();
    const slot={start:'2099-01-02T09:00:00-03:00',end:'2099-01-02T10:00:00-03:00'};
    component.selectDate('2099-01-02');
    component.selectSlot(slot);expect(component.booking.selection()).toBeNull();
    api.slots.mockReturnValue(of([slot]));
    component.search();fixture.detectChanges();
    const button=fixture.nativeElement.querySelector('.slots button') as HTMLButtonElement;
    button.click();fixture.detectChanges();
    expect(component.booking.selection()?.start).toBe(slot.start);
    expect(text()).toContain('Solicitar código');
    expect(text()).not.toContain(PROFESSIONAL_ID);
  });
  it('locks filters during the booking and clears contact on tenant change', () => {
    choose();
    const slot={start:'2099-01-02T09:00:00-03:00',end:'2099-01-02T10:00:00-03:00'};
    api.slots.mockReturnValue(of([slot]));
    component.search();component.selectSlot(slot);
    component.booking.email.set('test@example.test');
    component.selectService(OTHER_SERVICE_ID);
    expect(component.serviceId()).toBe(SERVICE_ID);
    api.tenant.mockReturnValue(of({...TENANT,slug:'other'}));
    route.next(convertToParamMap({slug:'other'}));
    expect(component.booking.email()).toBe('');
    expect(component.booking.selection()).toBeNull();
  });
});
