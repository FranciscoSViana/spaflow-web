import { CommonModule, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { TenantPermissionCode } from '../../../../../core/auth/constants/tenant-permissions.constants';
import { BookingService } from '../../../bookings/services/booking.service';
import { BookingPartyLookupService } from '../../../bookings/services/booking-party-lookup.service';
import { FinancialReadService } from '../../services/financial-read.service';
import { FinancialMutationService } from '../../services/financial-mutation.service';
import { FinancialMutationCommand, FinancialMutationResult } from '../../models/financial-mutation.model';
import { FinancialReadRow } from '../../models/financial-read.model';
import { FinancialMutationsComponent } from './financial-mutations.component';

describe('FinancialMutationsComponent',()=>{
  const id='11111111-1111-4111-8111-111111111111';
  const row:FinancialReadRow={id,recordNumber:'7',title:'Recebível',reference:'Agendamento 000003',amount:175,status:'Em aberto',actor:'—',date:null};
  const category:FinancialReadRow={...row,title:'Insumos',status:'Ativa',amount:null,categoryDescription:'Material descartável'};
  const payment:FinancialReadRow={...row,title:'Pagamento',amount:50,status:'Pix',paymentSource:'MANUAL'};
  let fixture:ComponentFixture<FinancialMutationsComponent>;let component:FinancialMutationsComponent;
  const denied=signal<ReadonlySet<TenantPermissionCode>>(new Set<TenantPermissionCode>());
  const deny=(permission:TenantPermissionCode):void=>{
    denied.update(previous=>new Set<TenantPermissionCode>([...previous,permission]));
  };
  const execute=vi.fn<(c:FinancialMutationCommand)=>ReturnType<FinancialMutationService['execute']>>();
  const categories=vi.fn(()=>of({content:[category],page:0,size:20,hasNext:false}));
  const bookingList=vi.fn(()=>of([]));
  const customerName=vi.fn(()=>of('000004 — Cliente de teste'));
  function context(view:string,detailRow:FinancialReadRow|null=null,rows:readonly FinancialReadRow[]=[]):void {
    fixture.componentRef.setInput('view',view);
    fixture.componentRef.setInput('detail',detailRow?{row:detailRow,labels:[{label:'Valor a receber',amount:100},{label:'Valor a pagar',amount:100}]}:null);
    fixture.componentRef.setInput('rows',rows);
    fixture.detectChanges();
  }
  const result:FinancialMutationResult={row,replayed:false};
  beforeEach(async()=>{
    registerLocaleData(localePt,'pt-BR'); denied.set(new Set<TenantPermissionCode>());execute.mockReset();execute.mockReturnValue(of(result));categories.mockClear();bookingList.mockClear();customerName.mockClear();
    await TestBed.configureTestingModule({imports:[CommonModule,ReactiveFormsModule],declarations:[FinancialMutationsComponent],
      providers:[
        {provide:TenantActionAuthorizationService,useValue:{canExecute:(permissions:readonly TenantPermissionCode[])=>permissions.every(p=>!denied().has(p)),canRead:(p:TenantPermissionCode)=>!denied().has(p)}},
        {provide:FinancialReadService,useValue:{page:categories}},
        {provide:BookingService,useValue:{list:bookingList}},
        {provide:BookingPartyLookupService,useValue:{getName:customerName}}
      ]}).overrideComponent(FinancialMutationsComponent,{set:{providers:[{provide:FinancialMutationService,useValue:{execute}}]}}).compileComponents();
    fixture=TestBed.createComponent(FinancialMutationsComponent);component=fixture.componentInstance;
    context('receivables');
  });
  it('does not offer write operations without permission',async()=>{
    await fixture.whenStable();
    expect(component.available()).toContain('create-receivable');
    expect(fixture.nativeElement.textContent).toContain('Gerar recebível');
    deny('tenant.finance.manage');
    await fixture.whenStable();
    expect(component.available()).toEqual([]);
    expect(fixture.nativeElement.textContent).not.toContain('Gerar recebível');
    component.begin('create-receivable');
    expect(component.action()).toBe(null);
    expect(execute).not.toHaveBeenCalled();
  });
  it('requires permission for booking selection',()=>{
    deny('tenant.bookings.read');expect(component.available()).toEqual([]);
  });
  it('requires explicit confirmation and validates the amount',()=>{
    context('payments',row);component.begin('payment');component.form.controls.amount.setValue('101');
    component.submit();expect(execute).not.toHaveBeenCalled();
    component.confirm.setValue(true);component.submit();expect(execute).not.toHaveBeenCalled();
    expect(component.error()).toContain('limite');
  });
  it('records a payment once, blocks duplicate submission while pending and refreshes',()=>{
    const response=new Subject<FinancialMutationResult>();execute.mockReturnValue(response);
    const changed=vi.fn();component.changed.subscribe(changed);
    context('payments',row);component.begin('payment');component.form.controls.amount.setValue('12,34');component.confirm.setValue(true);
    component.submit();component.submit();
    expect(execute).toHaveBeenCalledTimes(1);expect(component.busy()).toBe(true);expect(component.form.disabled).toBe(true);
    response.next(result);response.complete();expect(component.action()).toBe(null);expect(changed).toHaveBeenCalledTimes(1);
  });
  it('retains immutable command and key when retrying a failed mutation',()=>{
    execute.mockReturnValueOnce(throwError(()=>new Error('failed'))).mockReturnValueOnce(of({row,replayed:true}));
    context('payments',row);component.begin('payment');component.form.controls.amount.setValue('12,34');component.confirm.setValue(true);
    component.submit();const first=execute.mock.calls[0][0];expect(component.pending()).toBe(first);
    component.form.controls.amount.setValue('80');component.retry();
    expect(execute.mock.calls[1][0]).toBe(first);expect(first.draft.amount).toBe('12,34');expect(component.success()).toContain('resposta recuperada');
  });
  it('does not retry non-idempotent category creation and requires acknowledgement before leaving',()=>{
    execute.mockReturnValue(throwError(()=>new Error('failed')));
    context('categories');component.begin('create-category');component.form.controls.name.setValue('Insumos');component.confirm.setValue(true);component.submit();
    expect(component.mayRetry()).toBe(false);component.retry();expect(execute).toHaveBeenCalledTimes(1);
    component.dismiss();expect(component.action()).toBe('create-category');
    component.acknowledge.setValue(true);component.dismiss();expect(component.action()).toBe(null);
  });
  it('prefills category description and uses the selected record without exposing UUID',()=>{
    context('categories',null,[category]);component.rowChoice.setValue('0');component.begin('update-category');fixture.detectChanges();
    expect(component.form.controls.description.value).toBe('Material descartável');
    expect(fixture.nativeElement.textContent).toContain('000007');expect(fixture.nativeElement.textContent).not.toContain(id);
  });
  it('does not offer a refund for an online payment',()=>{
    context('payments',row,[{...payment,paymentSource:'ONLINE'}]);component.rowChoice.setValue('0');
    expect(component.available()).not.toContain('refund');
  });
  it('offers a manual refund through its own permission',()=>{
    context('payments',row,[payment]);component.rowChoice.setValue('0');expect(component.available()).toContain('refund');
    deny('tenant.finance.refund.execute');expect(component.available()).not.toContain('refund');
  });
  it('loads expense categories and uses the selected internal key',()=>{
    context('expenses');component.begin('create-expense');expect(categories).toHaveBeenCalledWith({view:'categories',page:0});
    component.targetChoice.setValue('0');component.form.controls.description.setValue('Material');component.form.controls.amount.setValue('12,34');component.confirm.setValue(true);
    component.submit();expect(execute).toHaveBeenCalledWith(expect.objectContaining({action:'create-expense',targetId:id}));
  });
  it('offers approval and cancellation only for eligible expenses',()=>{
    context('history',{...row,status:'Aguardando aprovação'});expect(component.available()).toEqual(['approve','cancel']);
    context('history',{...row,status:'Pago'});expect(component.available()).toEqual([]);
  });
  it('does not send a submission after action permission is revoked',()=>{
    context('payments',row);component.begin('payment');component.form.controls.amount.setValue('10');component.confirm.setValue(true);
    deny('tenant.finance.payment.execute');component.submit();expect(execute).not.toHaveBeenCalled();
  });
});
