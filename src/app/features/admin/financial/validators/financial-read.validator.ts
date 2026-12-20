import { isBusinessRecordNumber, formatBusinessRecordNumber, businessRecordLabel } from '../../../../shared/utils/business-record-number.util';
import { isTenantPermissionUuid } from '../../../../core/auth/validators/tenant-permission-response.validator';
import { FinancialReadRow, FinancialPage, FinancialView, FinancialDetail, FinancialTotals, FinancialRange } from '../models/financial-read.model';

type Obj = Record<string, unknown>;
const fail = (): never => { throw new Error('Resposta financeira inválida.'); };
function object(v: unknown): Obj {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return fail();
  return v as Obj;
}
export function financialId(v: unknown): string {
  return isTenantPermissionUuid(v) ? v : fail();
}
function number(v: unknown): string {
  return isBusinessRecordNumber(v) ? v : fail();
}
function text(v: unknown): string {
  if (typeof v !== 'string' || !v.trim()) return fail();
  return v;
}
function money(v: unknown, signed = false, aggregate = false): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || (!signed && v < 0)
      || Math.abs(v) > (aggregate ? 999999999999.99 : 9999999999.99)
      || Math.abs(v * 100 - Math.round(v * 100)) > Math.max(0.001,Math.abs(v*100)*Number.EPSILON)) return fail();
  return v;
}
function currency(o: Obj): void { if (o['currency'] !== 'BRL') fail(); }
function instant(v: unknown): string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v) || !Number.isFinite(Date.parse(v))) return fail();
  return v;
}
function actor(v: unknown): string {
  if (v === null) return 'Não identificado';
  const a = object(v);
  return businessRecordLabel(number(a['recordNumber']), text(a['fullName']));
}
const statuses: Readonly<Record<string,string>> = Object.freeze({
  OPEN:'Em aberto', PARTIALLY_PAID:'Parcialmente pago', PAID:'Pago', CANCELLED:'Cancelado',
  PENDING_APPROVAL:'Aguardando aprovação', APPROVED:'Aprovado',
  PIX:'Pix', CASH:'Dinheiro', CREDIT_CARD:'Cartão de crédito', DEBIT_CARD:'Cartão de débito',
  BANK_TRANSFER:'Transferência bancária', OTHER:'Outro', MANUAL:'Manual', ONLINE:'Online',
  CREATED:'Criada', PAYMENT_REGISTERED:'Pagamento registrado', PAYMENT_REVERSED:'Pagamento revertido',
  CUSTOMER_PAYMENT:'Recebimento', CUSTOMER_REFUND:'Estorno de cliente',
  EXPENSE_PAYMENT:'Pagamento de despesa', EXPENSE_REVERSAL:'Reversão de despesa'
});
function status(v: unknown, allowed: readonly string[]): string {
  const code = text(v);
  if (!allowed.includes(code)) return fail();
  return statuses[code];
}
const methods = ['PIX','CASH','CREDIT_CARD','DEBIT_CARD','BANK_TRANSFER','OTHER'];
const receivableStatuses = ['OPEN','PARTIALLY_PAID','PAID','CANCELLED'];
const expenseStatuses = ['PENDING_APPROVAL','APPROVED','PARTIALLY_PAID','PAID','CANCELLED'];
function ref(label: string, n: unknown): string { return label + ' ' + formatBusinessRecordNumber(number(n)); }
function requireParent(o: Obj, field: string, parent?: string): void {
  const actual = financialId(o[field]);
  if (parent && actual.toLowerCase() !== parent.toLowerCase()) fail();
}
export function normalizeFinancialRow(value: unknown, view: FinancialView, parent?: string): FinancialReadRow {
  const o = object(value); const id = financialId(o['id']);
  const recordNumber = view === 'discounts' || view === 'history' ? null : number(o['recordNumber']);
  let categoryDescription: string | null | undefined;
  let paymentSource: 'MANUAL' | 'ONLINE' | undefined;
  let title = '', reference = '', state = '', who = '—', date: string | null = null, amount: number | null = null;
  switch (view) {
    case 'receivables':
      currency(o); financialId(o['appointmentId']); title = 'Recebível';
      reference = ref('Agendamento', o['appointmentRecordNumber']); amount = money(o['originalAmount']);
      state = status(o['status'], receivableStatuses); date = instant(o['createdAt']); break;
    case 'expenses':
      currency(o); financialId(o['categoryId']); title = text(o['description']);
      reference = businessRecordLabel(number(o['categoryRecordNumber']), text(o['categoryName']));
      amount = money(o['amount']); state = status(o['status'], expenseStatuses); date = instant(o['createdAt']);
      who = actor(o['createdByActor']); break;
    case 'categories':
      title = text(o['name']); if (typeof o['active'] !== 'boolean') fail();
      if (o['description'] !== null && typeof o['description'] !== 'string') fail();
      categoryDescription = typeof o['description'] === 'string' ? o['description'] : null;
      state = o['active'] ? 'Ativa' : 'Inativa'; date = instant(o['createdAt']); break;
    case 'payments':
      requireParent(o,'receivableId',parent); title = 'Pagamento';
      reference = ref('Recebível',o['receivableRecordNumber']); amount = money(o['amount']);
      state = status(o['method'],methods); status(o['source'],['MANUAL','ONLINE']); paymentSource = o['source'] as 'MANUAL' | 'ONLINE'; who = actor(o['createdByActor']); date = instant(o['receivedAt']); break;
    case 'refunds':
      financialId(o['paymentId']); title = 'Estorno'; reference = ref('Pagamento',o['paymentRecordNumber']);
      amount = money(o['amount']); state = status(o['source'],['MANUAL','ONLINE']); who = actor(o['createdByActor']); date = instant(o['refundedAt']); break;
    case 'discounts':
      requireParent(o,'receivableId',parent); title = 'Desconto';
      reference = ref('Recebível',o['receivableRecordNumber']); money(o['previousDiscount']);
      amount = money(o['newDiscount']); who = actor(o['createdByActor']); date = instant(o['createdAt']); break;
    case 'expense-payments':
      currency(o); requireParent(o,'expenseId',parent); title = 'Pagamento de despesa';
      reference = ref('Despesa',o['expenseRecordNumber']); amount = money(o['amount']);
      state = status(o['method'],methods); who = actor(o['createdByActor']); date = instant(o['paidAt']); break;
    case 'reversals':
      currency(o); requireParent(o,'paymentId',parent); title = 'Reversão';
      reference = ref('Pagamento',o['paymentRecordNumber']); amount = money(o['amount']); who = actor(o['createdByActor']); date = instant(o['reversedAt']); break;
    case 'history':
      requireParent(o,'expenseId',parent); title = status(o['eventType'],['CREATED','APPROVED','PAYMENT_REGISTERED','PAYMENT_REVERSED','CANCELLED']);
      reference = ref('Despesa',o['expenseRecordNumber']);
      if (o['paymentId'] !== null) { financialId(o['paymentId']); reference += ' · ' + ref('Pagamento',o['paymentRecordNumber']); }
      if (o['reversalId'] !== null) { financialId(o['reversalId']); reference += ' · ' + ref('Reversão',o['reversalRecordNumber']); }
      state = status(o['newStatus'],expenseStatuses); who = actor(o['actor']); date = instant(o['createdAt']);
      break;
    case 'movements':
      currency(o); financialId(o['referenceId']); title = status(o['type'],['CUSTOMER_PAYMENT','CUSTOMER_REFUND','EXPENSE_PAYMENT','EXPENSE_REVERSAL']);
      reference = ref(o['type'] === 'CUSTOMER_PAYMENT' ? 'Recebível' : o['type'] === 'EXPENSE_PAYMENT' ? 'Despesa' : 'Pagamento',o['referenceRecordNumber']);
      amount = money(o['signedAmount'],true);
      if (typeof o['inflow'] !== 'boolean' || o['inflow'] !== (o['type'] === 'CUSTOMER_PAYMENT' || o['type'] === 'EXPENSE_REVERSAL')
          || money(o['amount']) <= 0 || (o['inflow'] ? amount !== money(o['amount']) : amount !== -money(o['amount']))) fail();
      state = o['inflow'] ? 'Entrada' : 'Saída'; date = instant(o['occurredAt']); break;
    default: return fail();
  }
  return Object.freeze({ id, recordNumber, title, reference, amount, status:state, actor:who, date, ...(categoryDescription !== undefined ? {categoryDescription} : {}), ...(paymentSource !== undefined ? {paymentSource} : {}) });
}
export function normalizeFinancialPage(value: unknown, view: FinancialView, page: number, size: number, parent?: string): FinancialPage {
  const o = object(value);
  const content = o['content']; const hasNext = o['hasNext'];
  if (!Array.isArray(content) || content.length > size || o['page'] !== page || o['size'] !== size
      || typeof hasNext !== 'boolean' || (hasNext && content.length === 0)) return fail();
  const rows = content.map(item => normalizeFinancialRow(item, view, parent));
  if (new Set(rows.map(row => row.id.toLowerCase())).size !== rows.length) return fail();
  return Object.freeze({ content:Object.freeze(rows), page, size, hasNext });
}
function totals(o: Obj, keys: readonly (readonly [string,string])[], signedKey = ''): FinancialTotals {
  return Object.freeze({labels:Object.freeze(keys.map(([field,label]) => Object.freeze({label,amount:money(o[field],field === signedKey,true)})))});
}
export function normalizeFinancialDetail(value: unknown, view: 'receivables'|'expenses', expectedId: string): FinancialDetail {
  const o=object(value);
  const row=normalizeFinancialRow(o[view === 'receivables' ? 'receivable' : 'expense'],view);
  if (row.id.toLowerCase() !== financialId(expectedId).toLowerCase()) return fail();
  const keys: readonly (readonly [string,string])[] = view === 'receivables'
    ? [['netAmount','Valor líquido'],['totalPaid','Total recebido'],['totalRefunded','Total estornado'],['netPaid','Recebido líquido'],['outstandingAmount','Saldo pendente'],['collectibleAmount','Valor a receber']]
    : [['totalPaid','Total pago'],['totalReversed','Total revertido'],['netPaid','Pago líquido'],['outstandingAmount','Saldo pendente'],['payableAmount','Valor a pagar']];
  return Object.freeze({row,...totals(o,keys)});
}
export function normalizeCashFlow(value: unknown, range: FinancialRange): FinancialTotals {
  const o=object(value); currency(o);
  if (Date.parse(instant(o['fromInclusive'])) !== Date.parse(range.from) || Date.parse(instant(o['toExclusive'])) !== Date.parse(range.to)) return fail();
  return totals(o,[['customerPayments','Recebimentos'],['customerRefunds','Estornos'],['expensePayments','Pagamentos de despesas'],['expenseReversals','Reversões'],['totalInflows','Entradas'],['totalOutflows','Saídas'],['netCashFlow','Saldo do período']],'netCashFlow');
}
export function financialDateRange(start: string, end: string): FinancialRange {
  const date = (s: string): Date => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return fail();
    const d=new Date(s+'T00:00:00');
    if (!Number.isFinite(d.getTime()) || localDate(d) !== s) return fail();
    return d;
  };
  const from=date(start), to=date(end); to.setDate(to.getDate()+1);
  if (from >= to || to.getTime()-from.getTime() > 366*86400000) return fail();
  return {from:from.toISOString(),to:to.toISOString()};
}
export function localDate(d: Date): string {
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
