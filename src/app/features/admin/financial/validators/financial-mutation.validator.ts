import { FinancialAction, FinancialDraft, FinancialMutationCommand, FINANCIAL_METHODS, canReplayFinancialAction } from '../models/financial-mutation.model';
import { FinancialView, FinancialReadRow } from '../models/financial-read.model';
import { financialId, normalizeFinancialRow } from './financial-read.validator';

type Body = Readonly<Record<string, string | number | null>>;
export interface FinancialMutationRequest {
  readonly method: 'POST' | 'PUT' | 'PATCH';
  readonly path: string;
  readonly body: Body | null;
  readonly key: string | null;
  readonly view: FinancialView;
  readonly expectedField: string | null;
  readonly expectedId: string | null;
  readonly expectedValues: Body;
  readonly hasReplayHeader: boolean;
  readonly created: boolean;
}

const invalid = (message: string): never => { throw new Error(message); };
export function parseFinancialAmount(value: string, zeroAllowed = false): number {
  if (typeof value !== 'string' || !/^\d{1,10}(?:[.,]\d{1,2})?$/.test(value.trim())) {
    return invalid('Informe um valor em reais, sem separador de milhares e com até duas casas decimais.');
  }
  const normalized = value.trim().replace(',', '.');
  const [whole, fraction = ''] = normalized.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents < (zeroAllowed ? 0 : 1) || cents > 999999999999) {
    return invalid('Valor financeiro inválido.');
  }
  return cents / 100;
}
function optional(value: string, max: number): string | null {
  if (typeof value !== 'string' || value.trim().length > max) return invalid('Texto inválido ou acima do limite permitido.');
  return value.trim() || null;
}
function required(value: string, max: number): string {
  return optional(value,max) ?? invalid('Preencha os campos obrigatórios.');
}
function calendarDate(value: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return invalid('Data inválida.');
  const date = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== value) return invalid('Data inválida.');
  return value;
}
function occurrence(value: string): string | null {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?\.\d{3}Z$/.test(value)) return invalid('Data da movimentação inválida.');
  calendarDate(value.slice(0,10));
  const time = Date.parse(value);
  if (!Number.isFinite(time) || time > Date.now() || new Date(time).toISOString() !== value) return invalid('Data da movimentação inválida ou futura.');
  return value;
}
function paymentMethod(draft: FinancialDraft): string {
  if (!FINANCIAL_METHODS.some(m=>m.value === draft.method)) return invalid('Selecione uma forma de pagamento.');
  return draft.method;
}

export function prepareFinancialMutation(command: FinancialMutationCommand): FinancialMutationRequest {
  const {action:a, draft:d} = command;
  const target = (): string => financialId(command.targetId);
  const amount = (): number => parseFinancialAmount(d.amount);
  const reason = (): string => required(d.reason,500);
  const memo = (): string | null => optional(d.notes,1000);
  const at = (): string | null => occurrence(d.occurredAt);
  const keyed = canReplayFinancialAction(a);
  const hasReplayHeader = keyed;
  const key = keyed && a !== 'create-receivable' ? financialId(command.key) : null;
  const make = (method: FinancialMutationRequest['method'], path: string, body: Body | null, view: FinancialView,
    expectedField: string | null, expectedId: string | null, expectedValues: Body = {}, created = true): FinancialMutationRequest =>
    Object.freeze({method,path,body:body ? Object.freeze(body) : null,view,expectedField,expectedId,
      expectedValues:Object.freeze(expectedValues),key,hasReplayHeader,created});
  switch(a) {
    case 'create-receivable':
      return make('POST','/receivables',{appointmentId:target()},'receivables','appointmentId',target());
    case 'discount': {
      const discount = parseFinancialAmount(d.amount,true), why = reason();
      return make('POST','/receivables/'+target()+'/discounts',{discount,reason:why},'discounts','receivableId',target(),{newDiscount:discount,reason:why});
    }
    case 'payment': {
      const body = {amount:amount(),method:paymentMethod(d),notes:memo(),receivedAt:at()};
      return make('POST','/receivables/'+target()+'/payments',body,'payments','receivableId',target(),{amount:body.amount,method:body.method,source:'MANUAL'});
    }
    case 'refund': {
      const body = {amount:amount(),reason:reason(),refundedAt:at()};
      return make('POST','/payments/'+target()+'/refunds',body,'refunds','paymentId',target(),{amount:body.amount,reason:body.reason,source:'MANUAL'});
    }
    case 'create-category': case 'update-category': {
      const body = {name:required(d.name,120),description:optional(d.description,500)};
      return a === 'create-category'
        ? make('POST','/expense-categories',body,'categories',null,null,{name:body.name,description:body.description})
        : make('PUT','/expense-categories/'+target(),body,'categories','id',target(),{name:body.name,description:body.description},false);
    }
    case 'activate-category': case 'deactivate-category':
      return make('PATCH','/expense-categories/'+target()+'/'+(a==='activate-category'?'activate':'deactivate'),null,'categories','id',target(),{},false);
    case 'create-expense': {
      const body = {categoryId:target(),description:required(d.description,500),supplierName:optional(d.supplierName,200),
        documentReference:optional(d.documentReference,120),notes:memo(),amount:amount(),
        competenceDate:calendarDate(d.competenceDate),dueDate:calendarDate(d.dueDate)};
      return make('POST','/expenses',body,'expenses','categoryId',target(),{amount:body.amount,description:body.description,competenceDate:body.competenceDate,dueDate:body.dueDate,status:'PENDING_APPROVAL'});
    }
    case 'approve':
      return make('POST','/expenses/'+target()+'/approve',null,'history','expenseId',target(),{eventType:'APPROVED',newStatus:'APPROVED'});
    case 'cancel': {
      const why = reason();
      return make('POST','/expenses/'+target()+'/cancel',{reason:why},'history','expenseId',target(),{eventType:'CANCELLED',newStatus:'CANCELLED',reason:why});
    }
    case 'expense-payment': {
      const body = {amount:amount(),method:paymentMethod(d),notes:memo(),paidAt:at()};
      return make('POST','/expenses/'+target()+'/payments',body,'expense-payments','expenseId',target(),{amount:body.amount,method:body.method});
    }
    case 'reversal': {
      const body = {amount:amount(),reason:reason(),reversedAt:at()};
      return make('POST','/expense-payments/'+target()+'/reversals',body,'reversals','paymentId',target(),{amount:body.amount,reason:body.reason});
    }
    default: return invalid('Operação financeira desconhecida.');
  }
}

export function validateFinancialMutationResponse(value: unknown, request: FinancialMutationRequest, action: FinancialAction): FinancialReadRow {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid('Resposta financeira inválida.');
  const record = value as Record<string,unknown>;
  if (request.expectedField && financialId(record[request.expectedField]).toLowerCase() !== request.expectedId?.toLowerCase()) {
    return invalid('Resposta financeira incompatível com o registro selecionado.');
  }
  for (const [field, expected] of Object.entries(request.expectedValues)) {
    if (record[field] !== expected) return invalid('Resposta financeira incompatível com a operação.');
  }
  if ((action === 'activate-category' && record['active'] !== true) ||
      (action === 'deactivate-category' && record['active'] !== false) ||
      (action === 'create-category' && record['active'] !== true)) return invalid('Situação inesperada da categoria.');
  return normalizeFinancialRow(value,request.view);
}
