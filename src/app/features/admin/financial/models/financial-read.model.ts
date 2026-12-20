export type FinancialRootView = 'receivables' | 'expenses' | 'categories' | 'movements';
export type FinancialView = FinancialRootView | 'payments' | 'refunds' | 'discounts' | 'expense-payments' | 'reversals' | 'history';
export interface FinancialReadRow {
  readonly id: string; // Internal routing key, not a display label.
  readonly recordNumber: string | null;
  readonly title: string;
  readonly reference: string;
  readonly amount: number | null;
  readonly status: string;
  readonly actor: string;
  readonly date: string | null;
  readonly categoryDescription?: string | null;
  readonly paymentSource?: 'MANUAL' | 'ONLINE';
}
export interface FinancialPage {
  readonly content: readonly FinancialReadRow[];
  readonly page: number;
  readonly size: number;
  readonly hasNext: boolean;
}
export interface FinancialTotals {
  readonly labels: readonly { readonly label: string; readonly amount: number }[];
}
export interface FinancialDetail extends FinancialTotals {
  readonly row: FinancialReadRow;
}
export interface FinancialRange {
  readonly from: string;
  readonly to: string;
}
export interface FinancialQuery {
  readonly view: FinancialView;
  readonly page: number;
  readonly parentId?: string;
  readonly range?: FinancialRange;
}
