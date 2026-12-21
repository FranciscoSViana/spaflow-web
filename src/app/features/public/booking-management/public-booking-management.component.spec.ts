import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicBookingManagementService } from '../services/public-booking-management.service';
import { BOOKING, BOOKING_ID, CHALLENGE, CONTACT, CREDENTIAL, SLUG, TOKEN } from './public-booking-management.fixture';
import { PublicBookingManagementComponent } from './public-booking-management.component';

describe('PublicBookingManagementComponent', () => {
  let fixture: ComponentFixture<PublicBookingManagementComponent>;
  let route: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  const api={requestAccess:vi.fn(),verifyAccess:vi.fn(),find:vi.fn()};
  beforeEach(async () => {
    vi.resetAllMocks();route=new BehaviorSubject(convertToParamMap({slug:SLUG}));
    api.requestAccess.mockReturnValue(of(CHALLENGE));api.verifyAccess.mockReturnValue(of(CREDENTIAL));api.find.mockReturnValue(of(BOOKING));
    await TestBed.configureTestingModule({declarations:[PublicBookingManagementComponent],providers:[
      {provide:ActivatedRoute,useValue:{paramMap:new BehaviorSubject(convertToParamMap({})),parent:{paramMap:route}}},
      {provide:PublicBookingManagementService,useValue:api}
    ]}).compileComponents();
    fixture=TestBed.createComponent(PublicBookingManagementComponent);fixture.detectChanges();
  });
  afterEach(() => fixture.destroy());
  const text=():string => fixture.nativeElement.textContent as string;
  function authorize():void {
    const flow=fixture.componentInstance.flow;
    flow.bookingReference.set(BOOKING_ID);flow.contact.set(CONTACT);flow.requestCode();flow.code.set('001234');flow.verifyCode();
    fixture.detectChanges();
  }
  it('shows access entry without exposing booking details', () => {
    expect(text()).toContain('Consultar agendamento');expect(text()).not.toContain(BOOKING.serviceName);expect(api.find).not.toHaveBeenCalled();
  });
  it('renders confirmed details and allowed actions without exposing the token', () => {
    authorize();expect(text()).toContain(BOOKING.serviceName);expect(text()).toContain('Confirmado');expect(text()).toContain('Reagendar');
    expect(text()).not.toContain(TOKEN);expect(text()).not.toContain(BOOKING_ID);expect(text()).not.toContain(CONTACT);
  });
  it('does not render forbidden actions', () => {
    api.find.mockReturnValue(of({...BOOKING,actions:{canCancel:false,canReschedule:false}}));
    authorize();expect(text()).toContain('Não há alterações disponíveis');expect(text()).not.toContain('Cancelar agendamento');
  });
  it('requires explicit checkbox before enabling cancellation confirmation', () => {
    authorize();fixture.componentInstance.flow.chooseOperation('cancel');fixture.detectChanges();
    const buttons=Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    const button=buttons.find(item=>item.textContent?.includes('Confirmar cancelamento'));
    expect(button?.disabled).toBe(true);
    fixture.componentInstance.flow.accepted.set(true);fixture.detectChanges();expect(button?.disabled).toBe(false);
  });
  it('clears details with a different route slug', () => {
    authorize();route.next(convertToParamMap({slug:'outro-spa'}));fixture.detectChanges();
    expect(text()).not.toContain(BOOKING.serviceName);expect(text()).toContain('Solicitar código de acesso');
  });
});
