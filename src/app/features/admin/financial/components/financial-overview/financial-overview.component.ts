import { Component, DestroyRef, OnInit, effect, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of, Subscription } from 'rxjs';
import { TENANT_PERMISSIONS } from '../../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { formatBusinessRecordNumber } from '../../../../../shared/utils/business-record-number.util';
import { FinancialReadService } from '../../services/financial-read.service';
import { FinancialRootView, FinancialView, FinancialReadRow, FinancialPage, FinancialDetail, FinancialTotals, FinancialRange } from '../../models/financial-read.model';
import { financialDateRange, localDate } from '../../validators/financial-read.validator';

@Component({
  selector: 'app-financial-overview', standalone: false,
  templateUrl: './financial-overview.component.html', styleUrl: './financial-overview.component.scss',
  providers: [TenantActionAuthorizationService, FinancialReadService]
})
export class FinancialOverviewComponent implements OnInit {
  private readonly authorization = inject(TenantActionAuthorizationService);
  private readonly service = inject(FinancialReadService);
  private readonly destroyRef = inject(DestroyRef);
  private subscription?: Subscription;
  private activeRange?: FinancialRange;
  readonly root = signal<FinancialRootView>('receivables');
  readonly view = signal<FinancialView>('receivables');
  readonly selected = signal<FinancialReadRow | null>(null);
  readonly payment = signal<FinancialReadRow | null>(null);
  readonly page = signal<FinancialPage | null>(null);
  readonly detail = signal<FinancialDetail | null>(null);
  readonly summary = signal<FinancialTotals | null>(null);
  readonly loading = signal(false);
  readonly mutationLocked = signal(false);
  readonly emptyRows: readonly FinancialReadRow[] = Object.freeze([]);
  readonly error = signal('');
  readonly startDate = new FormControl(localDate(new Date(Date.now() - 29 * 86400000)), {nonNullable:true});
  readonly endDate = new FormControl(localDate(new Date()), {nonNullable:true});
  readonly tabs: readonly {key:FinancialRootView;label:string}[] = [
    {key:'receivables',label:'Recebíveis'}, {key:'expenses',label:'Despesas'},
    {key:'categories',label:'Categorias de despesas'}, {key:'movements',label:'Fluxo de caixa'}
  ];
  readonly titles: Readonly<Record<FinancialView,string>> = {
    receivables:'Recebíveis',expenses:'Despesas',categories:'Categorias de despesas',movements:'Movimentos de caixa',
    payments:'Pagamentos recebidos',refunds:'Estornos',discounts:'Histórico de descontos',
    'expense-payments':'Pagamentos de despesas',history:'Histórico da despesa',reversals:'Reversões'
  };
  readonly canRead = (): boolean => this.authorization.canRead(TENANT_PERMISSIONS.FINANCE_READ);
  readonly register = formatBusinessRecordNumber;

  constructor() {
    effect(() => {
      if (!this.canRead()) {
        this.subscription?.unsubscribe();
        this.page.set(null); this.detail.set(null); this.summary.set(null);
        this.selected.set(null); this.payment.set(null);
        this.root.set('receivables'); this.view.set('receivables');
        this.loading.set(false); this.error.set(''); this.mutationLocked.set(false);
      }
    });
  }
  ngOnInit(): void { this.load(0); }

  selectRoot(root: FinancialRootView): void {
    if (!this.canRead() || this.mutationLocked()) return;
    this.root.set(root); this.view.set(root); this.selected.set(null); this.payment.set(null);
    if (root === 'movements') this.applyRange(); else this.load(0);
  }

  applyRange(): void {
    if (!this.canRead() || this.mutationLocked() || this.root() !== 'movements') return;
    try {
      this.activeRange = financialDateRange(this.startDate.value, this.endDate.value);
      this.load(0);
    } catch {
      this.activeRange = undefined;
      this.subscription?.unsubscribe();
      this.page.set(null); this.summary.set(null); this.detail.set(null); this.loading.set(false);
      this.error.set('Informe um período válido de até 366 dias.');
    }
  }

  canOpen(): boolean {
    return this.view() === 'receivables' || this.view() === 'expenses' || this.view() === 'expense-payments';
  }

  open(row: FinancialReadRow): void {
    if (!this.canRead() || this.mutationLocked() || !this.page()?.content.some(item => item.id === row.id)) return;
    if (this.view() === 'receivables' || this.view() === 'expenses') {
      this.selected.set(row); this.payment.set(null);
      this.view.set(this.root() === 'receivables' ? 'payments' : 'expense-payments');
    } else if (this.view() === 'expense-payments') {
      this.payment.set(row); this.view.set('reversals');
    } else return;
    this.load(0);
  }

  selectChild(view: FinancialView): void {
    if (!this.canRead() || this.mutationLocked() || !this.selected()) return;
    const allowed: readonly FinancialView[] = this.root() === 'receivables'
      ? ['payments','refunds','discounts'] : ['expense-payments','history'];
    if (!allowed.includes(view)) return;
    this.payment.set(null); this.view.set(view); this.load(0);
  }

  back(): void {
    if (!this.canRead() || this.mutationLocked()) return;
    if (this.payment()) { this.selectChild('expense-payments'); return; }
    this.selectRoot(this.root());
  }

  reloadAfterMutation(): void {
    this.mutationLocked.set(false);
    this.load(0);
  }

  load(page: number): void {
    if (!this.canRead() || this.mutationLocked() || !Number.isInteger(page) || page < 0) return;
    this.subscription?.unsubscribe();
    this.page.set(null); this.detail.set(null); this.summary.set(null);
    this.error.set(''); this.loading.set(true);
    const selected = this.selected(), view = this.view(), root = this.root(), range = this.activeRange;
    if (view === 'movements' && !range) { this.loading.set(false); this.error.set('Informe um período válido.'); return; }
    const parentId = view === 'reversals' ? this.payment()?.id : selected?.id;
    this.subscription = forkJoin({
      page: this.service.page({view,page,parentId,range}),
      detail: selected && (root === 'receivables' || root === 'expenses')
        ? this.service.detail(root,selected.id) : of(null),
      summary: view === 'movements' && range ? this.service.summary(range) : of(null)
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        if (!this.canRead()) return;
        this.page.set(result.page); this.detail.set(result.detail); this.summary.set(result.summary);
        this.loading.set(false);
      },
      error: () => {
        this.page.set(null); this.detail.set(null); this.summary.set(null); this.loading.set(false);
        if (this.canRead()) this.error.set('Não foi possível consultar os dados financeiros. Tente novamente.');
      }
    });
  }
}
