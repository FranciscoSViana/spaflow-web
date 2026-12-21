import { Component, DestroyRef, HostListener, OnInit, effect, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../../../core/auth/services/auth';
import { TENANT_PERMISSIONS } from '../../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { isTenantPermissionUuid } from '../../../../../core/auth/validators/tenant-permission-response.validator';
import { Customer } from '../../models/customer.model';
import { CUSTOMER_LINK_REVIEW_LABELS, CustomerLinkReview } from '../../models/customer-link-review.model';
import { CustomerService } from '../../services/customer.service';
import { CustomerLinkReviewService } from '../../services/customer-link-review.service';
import { customerLabel } from '../../validators/customer.validator';
import { normalizeLinkReviewReference } from '../../validators/customer-link-review.validator';

@Component({
  selector: 'app-customer-link-review', standalone: false,
  templateUrl: './customer-link-review.component.html', styleUrl: './customer-link-review.component.scss',
  providers: [TenantActionAuthorizationService, CustomerService, CustomerLinkReviewService]
})
export class CustomerLinkReviewComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly authorization = inject(TenantActionAuthorizationService);
  private readonly customers = inject(CustomerService);
  private readonly service = inject(CustomerLinkReviewService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private customerRequest?: Subscription;
  private reviewRequest?: Subscription;
  private customerId = '';
  private revision = 0;
  readonly customer = signal<Customer | null>(null);
  readonly reference = signal('');
  readonly review = signal<CustomerLinkReview | null>(null);
  readonly loading = signal(false);
  readonly consulting = signal(false);
  readonly submitting = signal(false);
  readonly uncertain = signal(false);
  readonly decision = signal<'approve' | 'reject' | null>(null);
  readonly confirmed = signal(false);
  readonly notice = signal('');
  readonly error = signal('');
  readonly labels = CUSTOMER_LINK_REVIEW_LABELS;
  readonly label = customerLabel;
  readonly allowed = () => this.auth.hasRole(['TENANT_OWNER'], 'TENANT') && this.authorization.canRead(TENANT_PERMISSIONS.CUSTOMERS_READ);

  constructor() {
    effect(() => {
      if (!this.allowed()) {
        this.revision++;
        this.customerRequest?.unsubscribe(); this.reviewRequest?.unsubscribe();
        this.customer.set(null); this.review.set(null);
        if (!this.submitting() && !this.uncertain()) this.reference.set('');
        this.loading.set(false); this.consulting.set(false);
        if (this.submitting()) this.uncertain.set(true);
        this.submitting.set(false); this.clearDecision(); this.notice.set(''); this.error.set('');
      }
    });
  }

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.revision++;
      this.customerRequest?.unsubscribe(); this.reviewRequest?.unsubscribe();
      if (this.submitting()) this.uncertain.set(true);
      this.submitting.set(false); this.consulting.set(false); this.loading.set(false);
      this.customerId = params.get('id') || '';
      // Preserve a reference after an unresolved write for read-only reconciliation.
      if (!this.uncertain()) this.reference.set('');
      this.customer.set(null); this.review.set(null); this.clearDecision(); this.notice.set(''); this.error.set('');
      this.loadCustomer();
    });
  }

  loadCustomer(): void {
    if (!this.allowed() || this.loading() || this.submitting() || this.consulting()) return;
    if (!isTenantPermissionUuid(this.customerId)) { this.error.set('Cliente inválido.'); return; }
    const revision = this.revision;
    this.customer.set(null); this.review.set(null); this.clearDecision(); this.error.set('');
    this.loading.set(true);
    this.customerRequest = this.customers.get(this.customerId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => {
        if (revision !== this.revision || !this.allowed()) return;
        this.loading.set(false);
        if (value.id !== this.customerId) { this.error.set('Identidade do cliente inconsistente.'); return; }
        this.customer.set(value);
      },
      error: () => { if (revision === this.revision) { this.loading.set(false); this.error.set('Não foi possível consultar o cliente.'); } }
    });
  }

  changeReference(value: string): void {
    if (this.submitting() || this.consulting() || this.uncertain()) return;
    this.reference.set(value); this.review.set(null); this.clearDecision(); this.notice.set(''); this.error.set('');
  }

  private clearDecision(): void { this.decision.set(null); this.confirmed.set(false); }

  consult(): void {
    if (!this.allowed() || !this.customer() || this.submitting() || this.consulting()) return;
    this.review.set(null); this.clearDecision(); this.notice.set(''); this.error.set('');
    let reference: string;
    try { reference = normalizeLinkReviewReference(this.reference()); }
    catch { this.error.set('Informe uma referência válida da solicitação.'); return; }
    this.reference.set(reference);
    const revision = this.revision;
    const reconciliation = this.uncertain();
    this.consulting.set(true);
    this.reviewRequest = this.service.find(reference).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: review => {
        if (revision !== this.revision || !this.allowed()) return;
        this.consulting.set(false); this.review.set(review); this.uncertain.set(false);
        if (reconciliation) this.notice.set(review.status === 'PENDING'
          ? 'A solicitação permanece pendente. Confira novamente os dados antes de decidir.'
          : 'Situação atual consultada. O contrato não identifica o cadastro aprovado; não presuma que o vínculo foi concluído.');
      },
      error: () => { if (revision === this.revision) { this.consulting.set(false); this.error.set('Não foi possível consultar a solicitação. Confira a referência e tente consultar novamente.'); } }
    });
  }

  canDecide(): boolean {
    const review = this.review();
    return this.allowed() && !!this.customer() && !!review && review.requestId === this.reference() &&
      review.status === 'PENDING' && Date.parse(review.expiresAt) > Date.now() &&
      !this.loading() && !this.consulting() && !this.submitting() && !this.uncertain();
  }

  choose(value: 'approve' | 'reject'): void {
    if (!this.canDecide()) return;
    this.decision.set(value); this.confirmed.set(false);
  }
  confirm(value: boolean): void { this.confirmed.set(this.canDecide() && this.decision() !== null && value); }
  cancelDecision(): void { if (!this.submitting()) this.clearDecision(); }

  submit(): void {
    const review = this.review(), customer = this.customer(), decision = this.decision();
    if (!this.canDecide() || !this.confirmed() || !review || !customer || !decision) return;
    const revision = this.revision;
    this.clearDecision(); this.submitting.set(true); this.notice.set(''); this.error.set('');
    const failed = (): void => {
      if (revision !== this.revision) return;
      this.submitting.set(false); this.review.set(null); this.uncertain.set(true);
      this.error.set('Não foi possível confirmar o resultado. Consulte a mesma solicitação antes de tomar outra decisão. Nenhum reenvio automático será realizado.');
    };
    if (decision === 'approve') {
      this.reviewRequest = this.service.approve(review.requestId, customer.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: result => {
          if (revision !== this.revision || !this.allowed()) return;
          this.submitting.set(false); this.review.set(result);
          this.notice.set('Solicitação autorizada. O cliente ainda precisa confirmar o vínculo no portal.');
        }, error: failed
      });
    } else {
      this.reviewRequest = this.service.reject(review.requestId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          if (revision !== this.revision || !this.allowed()) return;
          this.submitting.set(false); this.review.set(null);
          this.notice.set('Solicitação recusada. Nenhum vínculo foi criado.');
        }, error: failed
      });
    }
  }

  canLeave(): boolean {
    return !(this.submitting() || this.uncertain()) ||
      window.confirm('O resultado da revisão ainda pode estar pendente. Deseja sair sem consultar a situação?');
  }
  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent): void {
    if (this.submitting() || this.uncertain()) { event.preventDefault(); event.returnValue = ''; }
  }
}
