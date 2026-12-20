import { TENANT_PERMISSIONS, TenantPermissionCode } from '../../../../core/auth/constants/tenant-permissions.constants';
import { FinancialReadRow } from './financial-read.model';

export const FINANCIAL_ACTIONS = Object.freeze({
  'create-receivable': {label:'Gerar recebível',permission:TENANT_PERMISSIONS.FINANCE_MANAGE},
  discount: {label:'Definir desconto total',permission:TENANT_PERMISSIONS.FINANCE_DISCOUNT_MANAGE},
  payment: {label:'Registrar recebimento',permission:TENANT_PERMISSIONS.FINANCE_PAYMENT_EXECUTE},
  refund: {label:'Registrar estorno',permission:TENANT_PERMISSIONS.FINANCE_REFUND_EXECUTE},
  'create-category': {label:'Nova categoria',permission:TENANT_PERMISSIONS.FINANCE_MANAGE},
  'update-category': {label:'Editar categoria',permission:TENANT_PERMISSIONS.FINANCE_MANAGE},
  'activate-category': {label:'Ativar categoria',permission:TENANT_PERMISSIONS.FINANCE_MANAGE},
  'deactivate-category': {label:'Inativar categoria',permission:TENANT_PERMISSIONS.FINANCE_MANAGE},
  'create-expense': {label:'Nova despesa',permission:TENANT_PERMISSIONS.FINANCE_EXPENSE_CREATE},
  approve: {label:'Aprovar despesa',permission:TENANT_PERMISSIONS.FINANCE_PAYMENT_APPROVE},
  cancel: {label:'Cancelar despesa',permission:TENANT_PERMISSIONS.FINANCE_MANAGE},
  'expense-payment': {label:'Registrar pagamento de despesa',permission:TENANT_PERMISSIONS.FINANCE_PAYMENT_EXECUTE},
  reversal: {label:'Registrar reversão',permission:TENANT_PERMISSIONS.FINANCE_EXPENSE_REVERSAL_EXECUTE}
} as const);

export type FinancialAction = keyof typeof FINANCIAL_ACTIONS;
export type FinancialPaymentMethod = 'PIX' | 'CASH' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'BANK_TRANSFER' | 'OTHER';
export const FINANCIAL_METHODS: readonly {value: FinancialPaymentMethod; label: string}[] = Object.freeze([
  {value:'PIX',label:'Pix'}, {value:'CASH',label:'Dinheiro'}, {value:'CREDIT_CARD',label:'Cartão de crédito'},
  {value:'DEBIT_CARD',label:'Cartão de débito'}, {value:'BANK_TRANSFER',label:'Transferência bancária'}, {value:'OTHER',label:'Outro'}
]);

export interface FinancialDraft {
  readonly amount: string;
  readonly method: string;
  readonly notes: string;
  readonly reason: string;
  readonly occurredAt: string;
  readonly name: string;
  readonly description: string;
  readonly supplierName: string;
  readonly documentReference: string;
  readonly competenceDate: string;
  readonly dueDate: string;
}

export interface FinancialMutationCommand {
  readonly action: FinancialAction;
  readonly targetId: string | null;
  readonly key: string;
  readonly draft: FinancialDraft;
}

export interface FinancialMutationResult {
  readonly row: FinancialReadRow;
  readonly replayed: boolean;
}

export function financialActionPermissions(action: FinancialAction): readonly TenantPermissionCode[] {
  const permission = FINANCIAL_ACTIONS[action].permission;
  return action === 'create-receivable'
    ? [TENANT_PERMISSIONS.FINANCE_READ, permission, TENANT_PERMISSIONS.BOOKINGS_READ]
    : [TENANT_PERMISSIONS.FINANCE_READ, permission];
}

export function canReplayFinancialAction(action: FinancialAction): boolean {
  // Receivables are naturally idempotent by appointment; category requests do not expose idempotency keys.
  return !['create-category','update-category','activate-category','deactivate-category'].includes(action);
}
