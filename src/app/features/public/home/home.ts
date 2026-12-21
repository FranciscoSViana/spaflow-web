import { Component, HostListener, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { forkJoin, Subscription } from 'rxjs';
import { PublicProfessional, PublicService, PublicSlot, PublicTenant } from '../models/public-catalog.model';
import { PublicBookingFlow } from '../booking/public-booking-flow';
import { PublicBookingService } from '../services/public-booking.service';
import { PublicCatalogService } from '../services/public-catalog.service';
import { tenantDate, validatePublicDate } from '../validators/public-catalog.validator';

@Component({
  selector: 'app-home',
  standalone: false,
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home implements OnInit, OnDestroy {
  private readonly api = inject(PublicCatalogService);
  private readonly route = inject(ActivatedRoute);
  private routeSub?: Subscription;
  private catalogSub?: Subscription;
  private professionalSub?: Subscription;
  private slotSub?: Subscription;
  private slug = '';

  readonly booking = new PublicBookingFlow(inject(PublicBookingService));
  readonly tenant = signal<PublicTenant | null>(null);
  readonly services = signal<readonly PublicService[]>([]);
  readonly professionals = signal<readonly PublicProfessional[]>([]);
  readonly slots = signal<readonly PublicSlot[]>([]);
  readonly serviceId = signal('');
  readonly professionalId = signal('');
  readonly date = signal('');
  readonly today = signal('');
  readonly catalogLoading = signal(false);
  readonly professionalLoading = signal(false);
  readonly slotLoading = signal(false);
  readonly searched = signal(false);
  readonly catalogError = signal('');
  readonly professionalError = signal('');
  readonly slotError = signal('');

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe(params => {
      this.slug = params.get('slug') ?? '';
      this.load();
    });
  }
  ngOnDestroy(): void {
    this.booking.reset();
    this.routeSub?.unsubscribe();
    this.catalogSub?.unsubscribe();
    this.professionalSub?.unsubscribe();
    this.slotSub?.unsubscribe();
  }
  load(): void {
    this.booking.reset();
    this.catalogSub?.unsubscribe();
    this.professionalSub?.unsubscribe();
    this.clearSlots();
    this.tenant.set(null);
    this.services.set([]);
    this.professionals.set([]);
    this.serviceId.set('');
    this.professionalId.set('');
    this.date.set('');
    this.today.set('');
    this.professionalError.set('');
    this.professionalLoading.set(false);
    this.catalogError.set('');
    this.catalogLoading.set(true);
    this.catalogSub = forkJoin({ tenant: this.api.tenant(this.slug), services: this.api.services(this.slug) }).subscribe({
      next: ({tenant, services}) => {
        this.tenant.set(tenant);
        this.services.set(services);
        const today = tenantDate(new Date(), tenant.timezone);
        this.today.set(today);
        this.date.set(today);
        this.catalogLoading.set(false);
      },
      error: () => { this.catalogLoading.set(false); this.catalogError.set('Não foi possível consultar o estabelecimento e os serviços. Tente novamente.'); }
    });
  }
  selectService(id: string): void {
    if (this.booking.selection()) return;
    this.professionalSub?.unsubscribe();
    this.clearSlots();
    this.professionals.set([]);
    this.professionalId.set('');
    this.professionalError.set('');
    this.professionalLoading.set(false);
    this.serviceId.set(this.services().some(s => s.id === id) ? id : '');
    if (!this.serviceId()) return;
    this.professionalLoading.set(true);
    this.professionalSub = this.api.professionals(this.slug, this.serviceId()).subscribe({
      next: rows => { this.professionals.set(rows); this.professionalLoading.set(false); },
      error: () => { this.professionalLoading.set(false); this.professionalError.set('Não foi possível consultar os profissionais. Tente novamente.'); }
    });
  }
  selectProfessional(id: string): void {
    if (this.booking.selection()) return;
    this.clearSlots();
    this.professionalId.set(this.professionals().some(p => p.id === id) ? id : '');
  }
  selectDate(value: string): void {
    if (this.booking.selection()) return;
    this.clearSlots();
    this.date.set(value);
  }
  private clearSlots(): void {
    this.slotSub?.unsubscribe();
    this.slots.set([]);
    this.searched.set(false);
    this.slotLoading.set(false);
    this.slotError.set('');
  }
  search(): void {
    if (this.booking.selection()) return;
    this.clearSlots();
    const tenant = this.tenant();
    if (!tenant || !this.serviceId() || !this.professionalId()) return;
    try {
      validatePublicDate(this.date());
      if (this.date() < tenantDate(new Date(), tenant.timezone)) throw new Error();
    } catch { this.slotError.set('Informe uma data válida, a partir de hoje.'); return; }
    this.slotLoading.set(true);
    this.slotSub = this.api.slots(this.slug, this.serviceId(), this.professionalId(), this.date(), tenant.timezone).subscribe({
      next: rows => { this.slots.set(rows); this.searched.set(true); this.slotLoading.set(false); },
      error: () => { this.slotLoading.set(false); this.slotError.set('Não foi possível consultar os horários. Tente novamente.'); }
    });
  }
  isSlotSelectable(slot: PublicSlot): boolean {
    return !this.booking.selection() && Date.parse(slot.start) > Date.now();
  }
  selectSlot(slot: PublicSlot): void {
    if (this.booking.selection() || this.slotLoading()) return;
    const tenant = this.tenant();
    const service = this.services().find(row => row.id === this.serviceId());
    const professional = this.professionals().find(row => row.id === this.professionalId());
    const currentSlot = this.slots().find(row => row.start === slot.start && row.end === slot.end);
    if (!tenant || !service || !professional || !currentSlot || Date.parse(currentSlot.start) <= Date.now()) return;
    this.booking.open({ slug: tenant.slug, serviceId: service.id, professionalId: professional.id,
      serviceName: service.name, professionalName: professional.fullName, start: currentSlot.start,
      end: currentSlot.end, price: professional.price, timezone: tenant.timezone });
  }
  @HostListener('window:beforeunload', ['$event'])
  warnPendingBooking(event: BeforeUnloadEvent): void {
    if (this.booking.hasPendingBooking()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
  closeBooking(): void {
    if (!this.booking.canClose()) return;
    this.booking.reset();
    this.search();
  }
  async copyBookingReference(): Promise<void> {
    const receipt = this.booking.receipt();
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.bookingId);
      if (this.booking.receipt() === receipt) this.booking.notice.set('Referência de acesso copiada.');
    } catch {
      if (this.booking.receipt() === receipt) this.booking.notice.set('Não foi possível copiar a referência neste navegador.');
    }
  }
  bookingDate(value: string): string {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: this.tenant()?.timezone ?? 'UTC' }).format(new Date(value));
  }
  money(value: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  }
  time(value: string): string {
    return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: this.tenant()?.timezone ?? 'UTC' }).format(new Date(value));
  }
}
