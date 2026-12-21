import { Component, effect, HostListener, inject, OnDestroy, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import type { PublicBookingStatus } from '../../public/models/public-booking.model';
import { PublicCatalogService } from '../../public/services/public-catalog.service';
import { AuthenticatedCustomerBookingService } from '../services/authenticated-customer-booking.service';
import { CustomerPortalService } from '../services/customer-portal.service';
import { CustomerBookingFlow } from './customer-booking-flow';

const STATUS_LABELS: Record<PublicBookingStatus, string> = {
  PENDING_CONFIRMATION:'Aguardando confirmação', CONFIRMED:'Confirmado', CANCELLED:'Cancelado',
  COMPLETED:'Concluído', NO_SHOW:'Não compareceu', EXPIRED:'Expirado'
};

@Component({
  selector:'app-customer-booking', standalone:false, templateUrl:'./customer-booking.component.html',
  styleUrl:'./customer-booking.component.scss'
})
export class CustomerBookingComponent implements OnDestroy {
  private readonly portal = inject(CustomerPortalService);
  private readonly route = inject(ActivatedRoute);
  readonly sessionActive = () => !!this.portal.session();
  readonly initialSlug = this.route.snapshot.queryParamMap.get('spa') ?? '';
  readonly flow = new CustomerBookingFlow(inject(PublicCatalogService), inject(AuthenticatedCustomerBookingService), this.portal);
  private initialized = false;
  private readonly sessionEffect = effect(() => {
    const key = this.portal.session()?.key ?? null;
    untracked(() => {
      this.flow.syncSession(key);
      if (key && !this.initialized) {
        this.initialized = true;
        if (this.initialSlug) this.flow.load(this.initialSlug);
      }
    });
  });
  ngOnDestroy(): void { this.sessionEffect.destroy(); this.flow.destroy(); }
  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent): void {
    if (this.flow.hasPendingBooking()) { event.preventDefault(); event.returnValue = ''; }
  }
  money(value: number): string { return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value); }
  time(value: string, timezone: string): string {
    return new Intl.DateTimeFormat('pt-BR',{timeZone:timezone,dateStyle:'short',timeStyle:'short'}).format(new Date(value));
  }
  shortTime(value: string, timezone: string): string {
    return new Intl.DateTimeFormat('pt-BR',{timeZone:timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value));
  }
  status(value: PublicBookingStatus): string { return STATUS_LABELS[value]; }
}
