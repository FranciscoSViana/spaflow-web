import { Component, DestroyRef, OnInit, inject, signal, effect } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { TENANT_PERMISSIONS } from '../../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { AuthService } from '../../../../../core/auth/services/auth';
import { BookingService } from '../../../bookings/services/booking.service';
import { Booking } from '../../../bookings/models/booking.model';
import { BOOKING_STATUS_LABELS } from '../../../bookings/models/booking-status.model';
import { CustomerService } from '../../services/customer.service';
import { customerError } from '../../utils/customer-error.util';
import { Customer } from '../../models/customer.model';
import { customerLabel } from '../../validators/customer.validator';

@Component({
  selector: 'app-customer-details', standalone: false,
  templateUrl: './customer-details.component.html', styleUrl: './customer-details.component.scss',
  providers: [TenantActionAuthorizationService, CustomerService]
})
export class CustomerDetailsComponent implements OnInit {
  private readonly authorization = inject(TenantActionAuthorizationService);
  private readonly auth = inject(AuthService);
  private readonly service = inject(CustomerService);
  private readonly bookingService = inject(BookingService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;
  private historyRequest?: Subscription;
  private customerId = '';
  readonly customer = signal<Customer | null>(null);
  readonly bookings = signal<readonly Booking[]>([]);
  readonly historyLoaded = signal(false);
  readonly historyLoading = signal(false);
  readonly historyError = signal('');
  readonly loading = signal(false);
  readonly error = signal('');
  readonly label = customerLabel;
  readonly statusLabels = BOOKING_STATUS_LABELS;
  readonly canRead = () => this.authorization.canRead(TENANT_PERMISSIONS.CUSTOMERS_READ);
  readonly canReviewLinks = () => this.canRead() && this.auth.hasRole(['TENANT_OWNER'], 'TENANT');
  readonly canUpdate = () => this.authorization.canManage(TENANT_PERMISSIONS.CUSTOMERS_READ, TENANT_PERMISSIONS.CUSTOMERS_UPDATE);
  readonly canReadBookings = () => this.authorization.canManage(TENANT_PERMISSIONS.CUSTOMERS_READ, TENANT_PERMISSIONS.BOOKINGS_READ);
  constructor() {
    effect(() => {
      if (!this.canRead()) {
        this.request?.unsubscribe(); this.customer.set(null); this.loading.set(false); this.error.set('');
      }
      if (!this.canReadBookings()) this.clearHistory();
    });
  }
  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.customerId = params.get('id') || '';
      this.load();
    });
  }
  private clearHistory(): void {
    this.historyRequest?.unsubscribe();
    this.bookings.set([]); this.historyLoaded.set(false); this.historyLoading.set(false); this.historyError.set('');
  }
  load(): void {
    if (!this.canRead()) return;
    this.request?.unsubscribe(); this.clearHistory(); this.customer.set(null); this.error.set('');
    this.loading.set(true);
    this.request = this.service.get(this.customerId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: customer => { this.customer.set(customer); this.loading.set(false); },
      error: error => { this.error.set(customerError(error)); this.loading.set(false); }
    });
  }
  loadHistory(): void {
    const customer = this.customer();
    if (!customer || !this.canReadBookings()) return;
    this.clearHistory(); this.historyLoading.set(true);
    this.historyRequest = this.bookingService.list({ customerId: customer.id }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: bookings => {
        this.historyLoading.set(false);
        if (!this.canReadBookings() || this.customer()?.id !== customer.id) return;
        if (bookings.some(booking => booking.customerId.toLowerCase() !== customer.id.toLowerCase())) {
          this.historyError.set('A resposta de agendamentos é inconsistente.'); return;
        }
        this.bookings.set(bookings); this.historyLoaded.set(true);
      },
      error: error => { this.historyError.set(customerError(error)); this.historyLoading.set(false); }
    });
  }
}
