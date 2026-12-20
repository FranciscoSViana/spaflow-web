import { CommonModule, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { FinancialReadService } from '../../services/financial-read.service';
import { FinancialReadRow, FinancialQuery } from '../../models/financial-read.model';
import { FinancialOverviewComponent } from './financial-overview.component';

@Component({selector:'app-financial-mutations',standalone:false,template:''})
class FinancialMutationsStubComponent {
  @Input() view: unknown;
  @Input() detail: unknown;
  @Input() selectedPayment: unknown;
  @Input() rows: unknown;
  @Input() loading: unknown;
  @Output() lockedChange=new EventEmitter<boolean>();
  @Output() changed=new EventEmitter<void>();
}

describe('FinancialOverviewComponent', () => {
  const id='11111111-1111-4111-8111-111111111111';
  const row:FinancialReadRow={id,recordNumber:'7',title:'Recebível',reference:'Agendamento 000002',amount:175,status:'Em aberto',actor:'—',date:'2026-12-18T12:00:00Z'};
  const allowed=signal(true);
  const page=vi.fn((q:FinancialQuery)=>of({content:q.view==='receivables'?[row]:[],page:q.page,size:20,hasNext:false}));
  const detail=vi.fn(()=>of({row,labels:[{label:'Saldo pendente',amount:175}]}));
  const summary=vi.fn(()=>of({labels:[{label:'Entradas',amount:10}]}));
  let fixture:ComponentFixture<FinancialOverviewComponent>;
  let component:FinancialOverviewComponent;
  beforeEach(async()=>{
    registerLocaleData(localePt,'pt-BR');
    allowed.set(true); page.mockClear(); detail.mockClear(); summary.mockClear();
    await TestBed.configureTestingModule({imports:[CommonModule,ReactiveFormsModule],declarations:[FinancialOverviewComponent,FinancialMutationsStubComponent]})
      .overrideComponent(FinancialOverviewComponent,{set:{providers:[
        {provide:TenantActionAuthorizationService,useValue:{canRead:()=>allowed()}},
        {provide:FinancialReadService,useValue:{page,detail,summary}}
      ]}}).compileComponents();
    fixture=TestBed.createComponent(FinancialOverviewComponent); component=fixture.componentInstance;
    fixture.detectChanges();
  });
  it('renders sequential numbers and never technical UUIDs',()=>{
    const text:string=fixture.nativeElement.textContent;
    expect(text).toContain('000007'); expect(text).toContain('Agendamento 000002'); expect(text).not.toContain(id);
  });
  it('opens receipt details and payment history using internal IDs',()=>{
    component.open(row); fixture.detectChanges();
    expect(detail).toHaveBeenCalledWith('receivables',id);
    expect(page).toHaveBeenLastCalledWith(expect.objectContaining({view:'payments',parentId:id,page:0}));
    expect(fixture.nativeElement.textContent).toContain('Saldo pendente');
  });
  it('clears protected data and stops queries after permission revocation',()=>{
    allowed.set(false); fixture.detectChanges(); fixture.detectChanges();
    expect(component.page()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('000007');
    const count=page.mock.calls.length;
    component.selectRoot('expenses'); expect(page.mock.calls.length).toBe(count);
  });
  it('blocks navigation and refresh during an active financial operation',()=>{
    component.mutationLocked.set(true);
    const count=page.mock.calls.length;
    component.selectRoot('expenses'); component.open(row); component.load(1);
    expect(component.root()).toBe('receivables');
    expect(page.mock.calls.length).toBe(count);
  });
  it('reloads fresh records after a financial mutation',()=>{
    component.mutationLocked.set(true); component.reloadAfterMutation();
    expect(component.mutationLocked()).toBe(false);
    expect(page).toHaveBeenLastCalledWith(expect.objectContaining({view:'receivables',page:0}));
  });
  it('loads cash flow through the declared period',()=>{
    component.selectRoot('movements'); fixture.detectChanges();
    expect(summary).toHaveBeenCalledTimes(1);
    expect(page).toHaveBeenLastCalledWith(expect.objectContaining({view:'movements',page:0}));
    expect(fixture.nativeElement.textContent).toContain('Entradas');
  });
});
