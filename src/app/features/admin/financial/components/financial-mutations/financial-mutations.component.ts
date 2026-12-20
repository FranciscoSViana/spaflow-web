import { Component, DestroyRef, EventEmitter, HostListener, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, Subscription } from 'rxjs';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS } from '../../../../../core/auth/constants/tenant-permissions.constants';
import { formatBusinessRecordNumber, isBusinessRecordNumber } from '../../../../../shared/utils/business-record-number.util';
import { BookingService } from '../../../bookings/services/booking.service';
import { BookingPartyLookupService } from '../../../bookings/services/booking-party-lookup.service';
import { Booking } from '../../../bookings/models/booking.model';
import { FinancialReadService } from '../../services/financial-read.service';
import { FinancialMutationService } from '../../services/financial-mutation.service';
import { FinancialDetail, FinancialReadRow, FinancialView } from '../../models/financial-read.model';
import { FINANCIAL_ACTIONS, FINANCIAL_METHODS, FinancialAction, FinancialDraft, FinancialMutationCommand,
  canReplayFinancialAction, financialActionPermissions } from '../../models/financial-mutation.model';
import { prepareFinancialMutation } from '../../validators/financial-mutation.validator';
import { financialDateRange, localDate } from '../../validators/financial-read.validator';

interface Choice { readonly id: string; readonly label: string; readonly customerId?: string; }

@Component({
  selector:'app-financial-mutations', standalone:false,
  templateUrl:'./financial-mutations.component.html', styleUrl:'./financial-mutations.component.scss',
  providers:[FinancialMutationService]
})
export class FinancialMutationsComponent implements OnChanges {
  @Input({required:true}) view: FinancialView = 'receivables';
  @Input() detail: FinancialDetail | null = null;
  @Input() selectedPayment: FinancialReadRow | null = null;
  @Input() rows: readonly FinancialReadRow[] = [];
  @Input() loading = false;
  @Output() readonly lockedChange = new EventEmitter<boolean>();
  @Output() readonly changed = new EventEmitter<void>();
  private readonly authorization = inject(TenantActionAuthorizationService);
  private readonly mutation = inject(FinancialMutationService);
  private readonly read = inject(FinancialReadService);
  private readonly bookings = inject(BookingService);
  private readonly parties = inject(BookingPartyLookupService);
  private readonly destroyRef = inject(DestroyRef);

  readonly actions = FINANCIAL_ACTIONS;
  readonly methods = FINANCIAL_METHODS;
  readonly register = formatBusinessRecordNumber;
  readonly action = signal<FinancialAction | null>(null);
  readonly busy = signal(false);
  readonly lookupBusy = signal(false);
  readonly lookupError = signal('');
  readonly error = signal('');
  readonly success = signal('');
  readonly pending = signal<FinancialMutationCommand | null>(null);
  readonly targetLabel = signal('');
  readonly options = signal<readonly Choice[]>([]);
  readonly optionPage = signal(0);
  readonly hasNext = signal(false);
  readonly customerName = signal('');
  readonly targetChoice = new FormControl('',{nonNullable:true});
  readonly rowChoice = new FormControl('',{nonNullable:true});
  readonly confirm = new FormControl(false,{nonNullable:true});
  readonly acknowledge = new FormControl(false,{nonNullable:true});
  readonly bookingFrom = new FormControl(localDate(new Date()),{nonNullable:true});
  readonly bookingTo = new FormControl(localDate(new Date()),{nonNullable:true});
  readonly form = new FormGroup({
    amount: new FormControl('',{nonNullable:true}), method: new FormControl('PIX',{nonNullable:true}),
    notes:new FormControl('',{nonNullable:true}), reason:new FormControl('',{nonNullable:true}),
    occurredAt:new FormControl('',{nonNullable:true}), name:new FormControl('',{nonNullable:true}),
    description:new FormControl('',{nonNullable:true}), supplierName:new FormControl('',{nonNullable:true}),
    documentReference:new FormControl('',{nonNullable:true}), competenceDate:new FormControl('',{nonNullable:true}),
    dueDate:new FormControl('',{nonNullable:true})
  });

  private target: FinancialReadRow | null = null;
  private amountLimit: number | null = null;
  private lookup?: Subscription;
  private nameLookup?: Subscription;

  @HostListener('window:beforeunload',['$event'])
  warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.pending()) { event.preventDefault(); event.returnValue=''; }
  }

  ngOnChanges(): void { if (!this.action()) this.rowChoice.setValue(''); }

  can(action: FinancialAction): boolean {
    return this.authorization.canExecute(financialActionPermissions(action));
  }

  private at<T>(rows: readonly T[], index: string): T | null {
    if (!/^\d+$/.test(index)) return null;
    return rows[Number(index)] ?? null;
  }
  canChooseRow(): boolean {
    return (this.view==='categories' && this.can('update-category')) ||
      (this.view==='payments' && this.can('refund') && this.rows.some(row=>row.paymentSource==='MANUAL'));
  }
  pickedRow(): FinancialReadRow | null { return this.at(this.rows,this.rowChoice.value); }
  chosenOption(): Choice | null { return this.at(this.options(),this.targetChoice.value); }

  needsOption(action: FinancialAction): boolean { return action==='create-receivable' || action==='create-expense'; }
  needsAmount(action: FinancialAction): boolean { return ['discount','payment','refund','create-expense','expense-payment','reversal'].includes(action); }
  needsMethod(action: FinancialAction): boolean { return action==='payment' || action==='expense-payment'; }
  needsReason(action: FinancialAction): boolean { return ['discount','refund','cancel','reversal'].includes(action); }
  needsOccurrence(action: FinancialAction): boolean { return ['payment','refund','expense-payment','reversal'].includes(action); }
  isCategory(action: FinancialAction): boolean { return action==='create-category' || action==='update-category'; }
  mayRetry(): boolean {
    const command = this.pending();
    return !!command && canReplayFinancialAction(command.action) && this.can(command.action);
  }
  private total(label: string): number | null { return this.detail?.labels.find(value=>value.label===label)?.amount ?? null; }

  available(): readonly FinancialAction[] {
    if (this.loading) return [];
    const result: FinancialAction[] = [];
    const row = this.detail?.row;
    const chosen = this.pickedRow();
    if (this.view==='receivables') result.push('create-receivable');
    if (this.view==='expenses') result.push('create-expense');
    if (this.view==='categories') {
      result.push('create-category');
      if (chosen) result.push('update-category',chosen.status==='Ativa'?'deactivate-category':'activate-category');
    }
    if (row && ['payments','refunds','discounts'].includes(this.view) && row.status!=='Cancelado') {
      result.push('discount');
      if ((this.total('Valor a receber') ?? 0)>0) result.push('payment');
      if (this.view==='payments' && chosen?.paymentSource==='MANUAL' && (chosen.amount ?? 0)>0) result.push('refund');
    }
    if (row && ['expense-payments','history','reversals'].includes(this.view)) {
      if (row.status==='Aguardando aprovação') result.push('approve','cancel');
      if (row.status==='Aprovado') result.push('cancel');
      if (['Aprovado','Parcialmente pago'].includes(row.status) && (this.total('Valor a pagar') ?? 0)>0) result.push('expense-payment');
      if (this.view==='reversals' && this.selectedPayment && row.status!=='Cancelado') result.push('reversal');
    }
    return result.filter(value=>this.can(value));
  }

  begin(action: FinancialAction): void {
    if (this.action() || this.busy() || !this.available().includes(action)) return;
    this.target = action==='refund' || ['update-category','activate-category','deactivate-category'].includes(action)
      ? this.pickedRow() : action==='reversal' ? this.selectedPayment : this.detail?.row ?? null;
    if (this.needsOption(action) || action==='create-category') this.target=null;
    this.amountLimit = action==='discount' ? this.detail?.row.amount ?? null : action==='payment' ? this.total('Valor a receber')
      : action==='expense-payment' ? this.total('Valor a pagar') : action==='refund' || action==='reversal' ? this.target?.amount ?? null : null;
    const today=localDate(new Date());
    this.form.enable(); this.form.reset({
      amount:'',method:'PIX',notes:'',reason:'',occurredAt:'',name:action==='update-category'?this.target?.title??'':'',
      description:action==='update-category'?this.target?.categoryDescription??'':'',supplierName:'',documentReference:'',
      competenceDate:today,dueDate:today
    });
    this.confirm.reset(false); this.acknowledge.reset(false); this.targetChoice.enable(); this.targetChoice.reset('');
    this.options.set([]); this.error.set(''); this.lookupError.set(''); this.success.set(''); this.customerName.set('');
    this.targetLabel.set(this.target ? this.register(this.target.recordNumber)+' — '+this.target.title : '');
    this.action.set(action); this.lockedChange.emit(true);
    if (action==='create-expense') this.findCategories(0);
  }

  findBookings(): void {
    if (this.action()!=='create-receivable' || this.pending() || !this.can('create-receivable')) return;
    this.resetLookup();
    try {
      const range=financialDateRange(this.bookingFrom.value,this.bookingTo.value);
      if (Date.parse(range.to)-Date.parse(range.from)>31*86400000) throw new Error('Período inválido.');
      this.lookupBusy.set(true);
      this.lookup=forkJoin([
        this.bookings.list({status:'CONFIRMED',from:range.from,to:range.to}),
        this.bookings.list({status:'COMPLETED',from:range.from,to:range.to})
      ]).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: values=>{
          if (!this.can('create-receivable')) {this.lookupBusy.set(false);return;}
          const unique = new Map<string,Booking>();
          for (const booking of values.flat()) if (isBusinessRecordNumber(booking.recordNumber) && ['CONFIRMED','COMPLETED'].includes(booking.status)) unique.set(booking.id,booking);
          const dateFormat=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'});
          this.options.set([...unique.values()].map(b=>({
            id:b.id,customerId:b.customerId,label:this.register(b.recordNumber)+' — '+b.serviceNameSnapshot+' · '+
              dateFormat.format(new Date(b.start))+' · Cliente '+this.register(b.customerRecordNumber)
          })));
          this.lookupBusy.set(false);
          if (!this.options().length) this.lookupError.set('Nenhum agendamento elegível no período.');
        },
        error:()=>{this.lookupBusy.set(false);this.lookupError.set('Não foi possível consultar os agendamentos.');}
      });
    } catch { this.lookupBusy.set(false); this.lookupError.set('Informe um período válido de até 31 dias.'); }
  }

  findCategories(page: number): void {
    if (this.action()!=='create-expense' || this.pending() || !Number.isSafeInteger(page) || page<0 || !this.can('create-expense')) return;
    this.resetLookup(); this.lookupBusy.set(true);
    this.lookup=this.read.page({view:'categories',page}).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:r=>{
        if (!this.can('create-expense')) {this.lookupBusy.set(false);return;}
        this.options.set(r.content.filter(row=>row.status==='Ativa').map(row=>({id:row.id,label:this.register(row.recordNumber)+' — '+row.title})));
        this.optionPage.set(r.page); this.hasNext.set(r.hasNext); this.lookupBusy.set(false);
        if (!this.options().length) this.lookupError.set('Nenhuma categoria ativa nesta página.');
      },
      error:()=>{this.lookupBusy.set(false);this.lookupError.set('Não foi possível consultar as categorias.');}
    });
  }
  private resetLookup(): void {
    this.lookup?.unsubscribe(); this.nameLookup?.unsubscribe();
    this.options.set([]); this.targetChoice.reset(''); this.lookupError.set(''); this.customerName.set(''); this.hasNext.set(false);
  }
  selectBookingCustomer(): void {
    this.nameLookup?.unsubscribe(); this.customerName.set('');
    const option=this.chosenOption();
    if (this.action()!=='create-receivable' || !option?.customerId || !this.can('create-receivable')
      || !this.authorization.canRead(TENANT_PERMISSIONS.CUSTOMERS_READ)) return;
    this.nameLookup=this.parties.getName('customer',option.customerId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:name=>{if(this.chosenOption()?.id===option.id && this.can('create-receivable') && this.authorization.canRead(TENANT_PERMISSIONS.CUSTOMERS_READ)) this.customerName.set(name);},
      error:()=>{}
    });
  }

  submit(): void {
    const action=this.action();
    if (!action || this.busy() || this.pending() || this.lookupBusy() || !this.confirm.value || !this.can(action)) return;
    try {
      const choice=this.needsOption(action)?this.chosenOption():null;
      if (this.needsOption(action) && !choice) throw new Error('Selecione um registro.');
      const values=this.form.getRawValue();
      const occurredAt=values.occurredAt ? new Date(values.occurredAt).toISOString() : '';
      const draft: FinancialDraft=Object.freeze({...values,occurredAt});
      const command: FinancialMutationCommand=Object.freeze({
        action,targetId:choice?.id??this.target?.id??null,key:crypto.randomUUID(),draft
      });
      const request=prepareFinancialMutation(command);
      const requested=request.body?.['amount'] ?? request.body?.['discount'];
      if (typeof requested==='number' && this.amountLimit!==null && requested>this.amountLimit) throw new Error('Valor superior ao limite disponível.');
      if (choice) this.targetLabel.set(choice.label);
      this.pending.set(command); this.form.disable(); this.targetChoice.disable(); this.confirm.disable();
      this.execute(command);
    } catch(error) {
      this.error.set(error instanceof Error ? error.message : 'Confira os dados da operação.');
    }
  }

  retry(): void {
    const command=this.pending();
    if (!command || this.busy() || !this.mayRetry()) return;
    this.execute(command);
  }

  private execute(command: FinancialMutationCommand): void {
    if (!this.can(command.action)) return;
    this.busy.set(true); this.error.set(''); this.acknowledge.reset(false);
    this.mutation.execute(command).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result=>{
        this.busy.set(false);
        const suffix=result.row.recordNumber ? ' Registro '+this.register(result.row.recordNumber)+'.' : '';
        this.success.set((result.replayed?'Operação já registrada; resposta recuperada.':'Operação registrada com sucesso.')+suffix);
        this.close();
        this.changed.emit();
      },
      error:()=>{
        this.busy.set(false);
        // Even a malformed response can follow a committed mutation. Retain the exact request.
        this.error.set(canReplayFinancialAction(command.action)
          ? 'Não foi possível confirmar o resultado. Você pode repetir a mesma solicitação, sem alterar os dados, ou conferir o histórico antes de iniciar outra.'
          : 'Não foi possível confirmar o resultado. Esta operação não oferece chave de idempotência; confira a listagem antes de tentar novamente.');
      }
    });
  }

  dismiss(): void {
    if (this.busy() || (this.pending() && !this.acknowledge.value)) return;
    const uncertain=!!this.pending();
    this.close();
    if (uncertain) this.changed.emit();
  }
  private close(): void {
    this.resetLookup(); this.lookupBusy.set(false); this.error.set(''); this.pending.set(null); this.action.set(null);
    this.target=null; this.amountLimit=null; this.targetLabel.set(''); this.lockedChange.emit(false);
  }
}
