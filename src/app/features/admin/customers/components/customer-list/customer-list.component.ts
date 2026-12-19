import { Component, DestroyRef, OnInit, inject, signal, effect } from '@angular/core';
import { FormControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { TENANT_PERMISSIONS } from '../../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { CustomerService } from '../../services/customer.service';
import { customerError } from '../../utils/customer-error.util';
import { CustomerPage } from '../../models/customer.model';
import { customerLabel } from '../../validators/customer.validator';

@Component({
  selector: 'app-customer-list',
  standalone: false,
  templateUrl: './customer-list.component.html',
  styleUrl: './customer-list.component.scss',
  providers: [TenantActionAuthorizationService, CustomerService]
})
export class CustomerListComponent implements OnInit {
  private readonly authorization = inject(TenantActionAuthorizationService);
  private readonly service = inject(CustomerService);
  private readonly destroyRef = inject(DestroyRef);
  private subscription?: Subscription;
  private activeSearch = '';
  readonly search = new FormControl('', { nonNullable: true });
  readonly result = signal<CustomerPage | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly label = customerLabel;
  readonly canRead = () => this.authorization.canRead(TENANT_PERMISSIONS.CUSTOMERS_READ);
  readonly canCreate = () => this.authorization.canManage(TENANT_PERMISSIONS.CUSTOMERS_READ, TENANT_PERMISSIONS.CUSTOMERS_CREATE);

  constructor() {
    effect(() => {
      if (!this.canRead()) {
        this.subscription?.unsubscribe();
        this.result.set(null);
        this.loading.set(false);
        this.error.set('');
      }
    });
  }
  ngOnInit(): void { this.load(0); }
  submitSearch(): void {
    this.activeSearch = this.search.value.trim();
    this.load(0);
  }
  load(page: number): void {
    if (!this.canRead() || page < 0) return;
    this.subscription?.unsubscribe();
    this.result.set(null);
    this.error.set('');
    this.loading.set(true);
    this.subscription = this.service.list(this.activeSearch, page).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => { this.result.set(result); this.loading.set(false); },
      error: error => { this.error.set(customerError(error)); this.loading.set(false); }
    });
  }
}
