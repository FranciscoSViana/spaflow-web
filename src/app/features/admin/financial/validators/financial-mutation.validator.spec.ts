import { describe, it, expect } from 'vitest';
import { FINANCIAL_ACTIONS, FinancialAction, FinancialDraft, FinancialMutationCommand, canReplayFinancialAction, financialActionPermissions } from '../models/financial-mutation.model';
import { parseFinancialAmount, prepareFinancialMutation, validateFinancialMutationResponse } from './financial-mutation.validator';

describe('FinancialMutationValidator',()=>{
  const target='11111111-1111-4111-8111-111111111111', key='22222222-2222-4222-8222-222222222222';
  const draft:FinancialDraft={amount:'12,34',method:'PIX',notes:' nota ',reason:' ajuste ',occurredAt:'',
    name:' Categoria ',description:' Material ',supplierName:'Fornecedor',documentReference:'NF 1',competenceDate:'2026-12-01',dueDate:'2026-12-31'};
  const command=(action:FinancialAction,change:Partial<FinancialDraft>={},targetId:string|null=target):FinancialMutationCommand=>
    ({action,targetId,key,draft:{...draft,...change}});
  const routeCases: readonly (readonly [FinancialAction,string,string,boolean])[] = [
    ['create-receivable','POST','/receivables',false],
    ['discount','POST','/receivables/'+target+'/discounts',true],
    ['payment','POST','/receivables/'+target+'/payments',true],
    ['refund','POST','/payments/'+target+'/refunds',true],
    ['create-category','POST','/expense-categories',false],
    ['update-category','PUT','/expense-categories/'+target,false],
    ['activate-category','PATCH','/expense-categories/'+target+'/activate',false],
    ['deactivate-category','PATCH','/expense-categories/'+target+'/deactivate',false],
    ['create-expense','POST','/expenses',true],
    ['approve','POST','/expenses/'+target+'/approve',true],
    ['cancel','POST','/expenses/'+target+'/cancel',true],
    ['expense-payment','POST','/expenses/'+target+'/payments',true],
    ['reversal','POST','/expense-payments/'+target+'/reversals',true]
  ];
  it.each(routeCases)('maps the %s endpoint and idempotency contract',(action,method,path,needsKey)=>{
    const r=prepareFinancialMutation(command(action));
    expect(r.method).toBe(method); expect(r.path).toBe(path); expect(r.key).toBe(needsKey?key:null);
    expect(r.hasReplayHeader).toBe(canReplayFinancialAction(action));
    expect(financialActionPermissions(action)[0]).toBe('tenant.finance.read');
    expect(financialActionPermissions(action)).toContain(FINANCIAL_ACTIONS[action].permission);
  });
  it.each(['-1','1,234','1e3','1.000,01','0','NaN','10000000000','1.',''])('rejects invalid amount %s',value=>expect(()=>parseFinancialAmount(value)).toThrow());
  it('converts decimal strings to cents without grouping and permits maximum',()=>{
    expect(parseFinancialAmount('0,01')).toBe(.01);
    expect(parseFinancialAmount('9999999999.99')).toBe(9999999999.99);
    expect(parseFinancialAmount('0',true)).toBe(0);
  });
  it('serializes only the payment contract fields',()=>{
    expect(prepareFinancialMutation(command('payment')).body).toEqual({amount:12.34,method:'PIX',notes:'nota',receivedAt:null});
  });
  it('uses the absolute discount including zero',()=>expect(prepareFinancialMutation(command('discount',{amount:'0'})).body).toEqual({discount:0,reason:'ajuste'}));
  it('requires a reason',()=>expect(()=>prepareFinancialMutation(command('refund',{reason:' '}))).toThrow());
  it('rejects excessively long notes',()=>expect(()=>prepareFinancialMutation(command('payment',{notes:'a'.repeat(1001)}))).toThrow());
  it('rejects an unknown payment method',()=>expect(()=>prepareFinancialMutation(command('payment',{method:'BITCOIN'}))).toThrow());
  it('rejects a record number used as a technical target',()=>expect(()=>prepareFinancialMutation(command('refund',{},'000001'))).toThrow());
  it('rejects an invalid expense date',()=>expect(()=>prepareFinancialMutation(command('create-expense',{dueDate:'2026-02-30'}))).toThrow());
  it('rejects a future occurrence',()=>expect(()=>prepareFinancialMutation(command('payment',{occurredAt:'9999-01-01T00:00:00.000Z'}))).toThrow());
  it('allows a real past instant without changing it',()=>{
    const time='2025-12-18T12:00:00.000Z';
    expect(prepareFinancialMutation(command('reversal',{occurredAt:time})).body?.['reversedAt']).toBe(time);
  });
  it('never sends a body for approval or category status',()=>{
    expect(prepareFinancialMutation(command('approve')).body).toBe(null);
    expect(prepareFinancialMutation(command('deactivate-category')).body).toBe(null);
  });
  it('requires booking read permission for booking selection',()=>expect(financialActionPermissions('create-receivable')).toContain('tenant.bookings.read'));
  const payment={id:key,recordNumber:'4',receivableId:target,receivableRecordNumber:'3',amount:12.34,method:'PIX',source:'MANUAL',createdByActor:null,receivedAt:'2026-01-01T12:00:00Z'};
  it('checks returned parent and monetary value',()=>{
    const request=prepareFinancialMutation(command('payment'));
    expect(validateFinancialMutationResponse(payment,request,'payment').recordNumber).toBe('4');
    expect(()=>validateFinancialMutationResponse({...payment,receivableId:key},request,'payment')).toThrow();
    expect(()=>validateFinancialMutationResponse({...payment,amount:1},request,'payment')).toThrow();
  });
  it('rejects an online payment result for a manual registration',()=>{
    expect(()=>validateFinancialMutationResponse({...payment,source:'ONLINE'},prepareFinancialMutation(command('payment')),'payment')).toThrow();
  });
  it('preserves category description and rejects a missing description in an edit response',()=>{
    const dto={id:target,recordNumber:'4',name:'Categoria',description:'Material',active:true,createdAt:'2026-01-01T12:00:00Z'};
    const request=prepareFinancialMutation(command('update-category'));
    expect(validateFinancialMutationResponse(dto,request,'update-category').categoryDescription).toBe('Material');
    expect(()=>validateFinancialMutationResponse({...dto,description:undefined},request,'update-category')).toThrow();
  });
  it('rejects incorrect category status',()=>{
    const dto={id:target,recordNumber:'4',name:'Insumos',description:null,active:true,createdAt:'2026-01-01T12:00:00Z'};
    expect(()=>validateFinancialMutationResponse(dto,prepareFinancialMutation(command('deactivate-category')),'deactivate-category')).toThrow();
  });
});
