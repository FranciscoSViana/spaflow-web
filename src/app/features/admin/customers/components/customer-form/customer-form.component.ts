import { Component, DestroyRef, OnInit, inject, signal, effect } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { TENANT_PERMISSIONS } from '../../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { CustomerService } from '../../services/customer.service';
import { customerError } from '../../utils/customer-error.util';
import { Customer } from '../../models/customer.model';
import { CustomerRequest } from '../../requests/customer.request';
import { customerLabel, normalizeCustomerRequest } from '../../validators/customer.validator';

@Component({
  selector: 'app-customer-form', standalone: false,
  templateUrl: './customer-form.component.html', styleUrl: './customer-form.component.scss',
  providers: [TenantActionAuthorizationService, CustomerService]
})
export class CustomerFormComponent implements OnInit {
  private readonly authorization = inject(TenantActionAuthorizationService);
  private readonly service = inject(CustomerService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);
  private request?: Subscription;
  private write?: Subscription;
  readonly customer = signal<Customer | null>(null);
  readonly id = signal<string | null>(this.route.snapshot.paramMap.get('id'));
  readonly isEditing = () => this.id() !== null;
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly label = customerLabel;
  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    phone: ['', [Validators.required, Validators.maxLength(20)]],
    email: ['', [Validators.email, Validators.maxLength(254)]],
    notes: ['', Validators.maxLength(5000)]
  });
  readonly canSave = () => this.authorization.canManage(TENANT_PERMISSIONS.CUSTOMERS_READ,
    this.id() === null ? TENANT_PERMISSIONS.CUSTOMERS_CREATE : TENANT_PERMISSIONS.CUSTOMERS_UPDATE);

  constructor() {
    effect(() => {
      if (!this.canSave()) {
        this.request?.unsubscribe(); this.write?.unsubscribe();
        this.customer.set(null); this.form.reset(); this.loading.set(false); this.saving.set(false); this.error.set('');
      }
    });
  }
  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.request?.unsubscribe(); this.write?.unsubscribe();
      this.id.set(params.get('id')); this.customer.set(null); this.form.reset(); this.error.set('');
      this.loading.set(false); this.saving.set(false);
      const id = this.id();
      if (id === null || !this.canSave()) return;
      this.loading.set(true);
      this.request = this.service.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: customer => {
          this.customer.set(customer);
          this.form.reset({ fullName: customer.fullName, phone: customer.phone, email: customer.email || '', notes: customer.notes || '' });
          this.loading.set(false);
        },
        error: error => { this.error.set(customerError(error)); this.loading.set(false); }
      });
    });
  }
  save(): void {
    if (!this.canSave() || this.loading() || this.saving() || (this.id() !== null && !this.customer())) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    let request: CustomerRequest;
    try {
      request = normalizeCustomerRequest({ ...raw, email: raw.email || null, notes: raw.notes || null });
    } catch {
      this.error.set('Confira o nome, o telefone e o e-mail informados.'); return;
    }
    this.saving.set(true); this.error.set('');
    const id = this.id();
    const operation = id === null ? this.service.create(request) : this.service.update(id, request);
    this.write = operation.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: customer => {
        this.saving.set(false);
        if (this.canSave()) void this.router.navigate(['/admin/customers', customer.id]);
      },
      error: error => { this.error.set(customerError(error)); this.saving.set(false); }
    });
  }
}
