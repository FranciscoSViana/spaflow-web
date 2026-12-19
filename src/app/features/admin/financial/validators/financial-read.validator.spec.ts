import { describe, it, expect } from 'vitest';
import { normalizeFinancialRow, normalizeFinancialPage, normalizeFinancialDetail, normalizeCashFlow, financialDateRange, financialId } from './financial-read.validator';
import { FinancialView } from '../models/financial-read.model';

describe('FinancialReadValidator', () => {
  const id='11111111-1111-4111-8111-111111111111', parent='22222222-2222-4222-8222-222222222222';
  const date='2026-12-18T10:00:00Z', actor={recordNumber:'9',fullName:'Responsável Teste'};
  const base={id,recordNumber:'9223372036854775807',createdAt:date};
  const receivable={...base,appointmentId:parent,appointmentRecordNumber:'2',originalAmount:175,currency:'BRL',status:'OPEN'};
  const payment={...base,receivableId:parent,receivableRecordNumber:'3',amount:50,method:'PIX',source:'MANUAL',createdByActor:actor,receivedAt:date};
  const expense={...base,categoryId:parent,categoryRecordNumber:'4',categoryName:'Insumos',description:'Material',amount:12,currency:'BRL',status:'APPROVED',createdByActor:actor};
  const movement={...base,referenceId:parent,referenceRecordNumber:'4',type:'EXPENSE_PAYMENT',amount:12,signedAmount:-12,inflow:false,currency:'BRL',occurredAt:date};
  it('preserves BIGINT and displays the appointment register', () => {
    const r=normalizeFinancialRow(receivable,'receivables');
    expect(r.recordNumber).toBe('9223372036854775807'); expect(r.reference).toBe('Agendamento 000002');
  });
  it('presents actor registration and full name without UUID', () => {
    const r=normalizeFinancialRow(payment,'payments',parent);
    expect(r.actor).toBe('000009 — Responsável Teste'); expect(r.reference).not.toContain(parent);
  });
  it('does not replace missing actor with a technical identifier', () => {
    expect(normalizeFinancialRow({...payment,createdByActor:null},'payments',parent).actor).toBe('Não identificado');
  });
  it('rejects a different receivable identity', () => {
    expect(()=>normalizeFinancialRow(payment,'payments',id)).toThrow();
  });
  it('rejects unexpected status', () => expect(()=>normalizeFinancialRow({...receivable,status:'INVALID'},'receivables')).toThrow());
  it('rejects numeric record numbers', () => expect(()=>normalizeFinancialRow({...receivable,recordNumber:1},'receivables')).toThrow());
  it('rejects excess currency precision', () => expect(()=>normalizeFinancialRow({...receivable,originalAmount:1.001},'receivables')).toThrow());
  it('rejects another currency', () => expect(()=>normalizeFinancialRow({...expense,currency:'USD'},'expenses')).toThrow());
  it('rejects a technical ID as record number', () => expect(()=>normalizeFinancialRow({...receivable,recordNumber:id},'receivables')).toThrow());
  it('normalizes expenses with registered category', () => expect(normalizeFinancialRow(expense,'expenses').reference).toBe('000004 — Insumos'));
  it('preserves signed cash flow', () => expect(normalizeFinancialRow(movement,'movements').amount).toBe(-12));
  it('rejects inconsistent signed movements', () => expect(()=>normalizeFinancialRow({...movement,signedAmount:12},'movements')).toThrow());
  it('rejects inconsistent movement direction', () => expect(()=>normalizeFinancialRow({...movement,inflow:true,signedAmount:12},'movements')).toThrow());
  it('rejects duplicate data in page', () => expect(()=>normalizeFinancialPage({content:[receivable,receivable],page:0,size:20,hasNext:false},'receivables',0,20)).toThrow());
  it('accepts empty authorized pages', () => expect(normalizeFinancialPage({content:[],page:0,size:20,hasNext:false},'receivables',0,20).content).toEqual([]));
  it('rejects unexpected page', () => expect(()=>normalizeFinancialPage({content:[],page:1,size:20,hasNext:false},'receivables',0,20)).toThrow());
  it('rejects unknown view', () => expect(()=>normalizeFinancialRow(base,'unknown' as FinancialView)).toThrow());
  it('rejects invalid UUID before API use', () => expect(()=>financialId('000001')).toThrow());
  it('checks returned detail identity', () => {
    const dto={receivable,netAmount:175,totalPaid:50,totalRefunded:5,netPaid:45,outstandingAmount:130,collectibleAmount:130};
    expect(normalizeFinancialDetail(dto,'receivables',id).labels.length).toBe(6);
    expect(()=>normalizeFinancialDetail(dto,'receivables',parent)).toThrow();
  });
  it('validates cash summary interval and negative balance', () => {
    const range={from:'2026-12-01T00:00:00Z',to:'2026-12-19T00:00:00Z'};
    const dto={fromInclusive:range.from,toExclusive:range.to,currency:'BRL',customerPayments:10,customerRefunds:2,expensePayments:20,expenseReversals:0,totalInflows:10,totalOutflows:22,netCashFlow:-12};
    expect(normalizeCashFlow(dto,range).labels[6].amount).toBe(-12);
    expect(()=>normalizeCashFlow(dto,{...range,to:'2026-12-20T00:00:00Z'})).toThrow();
  });
  it('uses inclusive local calendar dates and exclusive API end', () => {
    const range=financialDateRange('2026-12-18','2026-12-18');
    expect(Date.parse(range.to)>Date.parse(range.from)).toBe(true);
    expect(new Date(range.from).getDate()).toBe(18); expect(new Date(range.to).getDate()).toBe(19);
  });
  it('rejects invalid calendar dates and inverted ranges', () => {
    expect(()=>financialDateRange('2026-02-30','2026-03-02')).toThrow();
    expect(()=>financialDateRange('2026-12-20','2026-12-18')).toThrow();
  });
  it('rejects periods exceeding the API limit', () => expect(()=>financialDateRange('2024-01-01','2026-12-18')).toThrow());
  it('displays discounts without fabricating record numbers', () => {
    const r=normalizeFinancialRow({id,receivableId:parent,receivableRecordNumber:'3',previousDiscount:0,newDiscount:5,createdByActor:actor,createdAt:date},'discounts',parent);
    expect(r.recordNumber).toBe(null); expect(r.reference).toBe('Recebível 000003');
  });
  it('displays history using the expense and payment registers', () => {
    const r=normalizeFinancialRow({id,expenseId:parent,expenseRecordNumber:'4',eventType:'PAYMENT_REGISTERED',newStatus:'PAID',paymentId:id,paymentRecordNumber:'7',reversalId:null,reversalRecordNumber:null,actor,createdAt:date},'history',parent);
    expect(r.recordNumber).toBe(null); expect(r.reference).toBe('Despesa 000004 · Pagamento 000007');
  });
  it('normalizes expense reversals', () => {
    const r=normalizeFinancialRow({...base,paymentId:parent,paymentRecordNumber:'3',amount:12,currency:'BRL',createdByActor:actor,reversedAt:date},'reversals',parent);
    expect(r.reference).toBe('Pagamento 000003');
  });
});
