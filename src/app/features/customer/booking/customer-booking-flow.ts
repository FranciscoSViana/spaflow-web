import { computed, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin, Observable, Subscription } from 'rxjs';
import type { PublicProfessional, PublicService, PublicSlot, PublicTenant } from '../../public/models/public-catalog.model';
import type { PublicBookingSelection } from '../../public/models/public-booking.model';
import { PublicCatalogService } from '../../public/services/public-catalog.service';
import { tenantDate, validatePublicDate, validatePublicSlug } from '../../public/validators/public-catalog.validator';
import type { AuthenticatedCustomerBookingResult, CreateAuthenticatedCustomerBookingRequest } from '../models/authenticated-customer-booking.model';
import { AuthenticatedCustomerBookingService } from '../services/authenticated-customer-booking.service';
import { CustomerPortalService } from '../services/customer-portal.service';
import { validateAuthenticatedBookingRequest } from '../validators/authenticated-customer-booking.validator';

type BookingPhase = 'catalog' | 'review' | 'uncertain' | 'relationship' | 'rejected' | 'receipt';
interface BookingState {
  readonly sessionKey: string | null;
  readonly tenant: PublicTenant | null;
  readonly services: readonly PublicService[];
  readonly professionals: readonly PublicProfessional[];
  readonly slots: readonly PublicSlot[];
  readonly serviceId: string;
  readonly professionalId: string;
  readonly date: string;
  readonly today: string;
  readonly searched: boolean;
  readonly busy: boolean;
  readonly error: string;
  readonly phase: BookingPhase;
  readonly selection: PublicBookingSelection | null;
  readonly phone: string;
  readonly message: string;
  readonly accepted: boolean;
  readonly receipt: AuthenticatedCustomerBookingResult | null;
}
interface PendingBooking {
  readonly sessionKey: string;
  readonly slug: string;
  readonly key: string;
  readonly body: CreateAuthenticatedCustomerBookingRequest;
}
function initial(sessionKey: string | null = null): BookingState {
  return { sessionKey, tenant: null, services: [], professionals: [], slots: [], serviceId: '', professionalId: '', date: '',
    today: '', searched: false, busy: false, error: '', phase: 'catalog', selection: null, phone: '', message: '', accepted: false, receipt: null };
}
const EMPTY = initial();
export class CustomerBookingFlow {
  private readonly state = signal<BookingState>(EMPTY);
  readonly view = computed(() => this.portal.session()?.key === this.state().sessionKey ? this.state() : EMPTY);
  private active?: Subscription;
  private pending: PendingBooking | null = null;

  constructor(private readonly catalog: PublicCatalogService, private readonly api: AuthenticatedCustomerBookingService,
    private readonly portal: CustomerPortalService, private readonly makeKey: () => string = () => globalThis.crypto.randomUUID()) {}

  syncSession(key: string | null): void {
    if (this.state().sessionKey === key) return;
    this.stop(); this.pending = null; this.state.set(initial(key));
  }
  destroy(): void { this.stop(); this.pending = null; this.state.set(EMPTY); }
  hasPendingBooking(): boolean { return this.pending !== null; }

  load(rawSlug: string): void {
    if (!this.ready('catalog')) return;
    const key = this.state().sessionKey;
    this.state.set(initial(key));
    let slug: string;
    try { slug = validatePublicSlug(rawSlug.trim().toLowerCase()); }
    catch { this.patch({error:'Informe o identificador público do spa, por exemplo spa-da-lu.'}); return; }
    this.run(forkJoin({ tenant: this.catalog.tenant(slug), services: this.catalog.services(slug) }), result => {
      if (result.tenant.slug !== slug) { this.patch({error:'Resposta de estabelecimento inválida.'}); return; }
      const today = tenantDate(new Date(), result.tenant.timezone);
      this.patch({tenant:result.tenant, services:result.services, date:today, today});
    }, () => this.patch({error:'Não foi possível consultar o estabelecimento. Confira o identificador e tente novamente.'}));
  }
  selectService(id: string): void {
    if (!this.ready('catalog')) return;
    const state = this.state();
    if (!state.tenant) return;
    const selected = state.services.find(item => item.id === id);
    this.patch({serviceId:selected?.id ?? '', professionalId:'', professionals:[], slots:[], searched:false, error:''});
    if (!selected) return;
    this.run(this.catalog.professionals(state.tenant.slug, selected.id),
      rows => this.patch({professionals:rows}), () => this.patch({error:'Não foi possível consultar os profissionais. Selecione o serviço novamente.'}));
  }
  selectProfessional(id: string): void {
    if (!this.ready('catalog')) return;
    const state = this.state();
    this.patch({professionalId:state.professionals.some(item => item.id === id && item.serviceId === state.serviceId) ? id : '',
      slots:[], searched:false, error:''});
  }
  selectDate(date: string): void {
    if (this.ready('catalog')) this.patch({date, slots:[], searched:false, error:''});
  }
  search(): void {
    if (!this.ready('catalog')) return;
    const state = this.state();
    if (!state.tenant || !state.serviceId || !state.professionalId) return;
    this.patch({slots:[], searched:false, error:''});
    try {
      const today = tenantDate(new Date(), state.tenant.timezone);
      this.patch({today});
      if (validatePublicDate(state.date) < today) throw new Error();
    } catch { this.patch({error:'Informe uma data válida a partir de hoje no fuso do estabelecimento.'}); return; }
    this.run(this.catalog.slots(state.tenant.slug, state.serviceId, state.professionalId, state.date, state.tenant.timezone),
      rows => this.patch({slots:rows.filter(slot => Date.parse(slot.start) > Date.now()), searched:true}),
      () => this.patch({error:'Não foi possível consultar os horários. Tente novamente.'}));
  }
  selectSlot(start: string): void {
    if (!this.ready('catalog')) return;
    const state = this.state();
    const slot = state.slots.find(item => item.start === start);
    const service = state.services.find(item => item.id === state.serviceId);
    const professional = state.professionals.find(item => item.id === state.professionalId && item.serviceId === state.serviceId);
    if (!state.tenant || !slot || !service || !professional || Date.parse(slot.start) <= Date.now()) return;
    this.patch({phase:'review', selection:{slug:state.tenant.slug, serviceId:service.id, professionalId:professional.id,
      serviceName:service.name, professionalName:professional.fullName, start:slot.start, end:slot.end, price:professional.price,
      timezone:state.tenant.timezone}, phone:'', message:'', accepted:false, error:''});
  }
  setPhone(value: string): void { if (this.ready('review')) this.patch({phone:value, accepted:false}); }
  setMessage(value: string): void { if (this.ready('review')) this.patch({message:value, accepted:false}); }
  setAccepted(value: boolean): void { if (this.ready('review')) this.patch({accepted:value}); }

  confirm(): void {
    if (!this.ready('review')) return;
    const state = this.state(), selected = state.selection;
    if (!selected || !state.accepted || !state.sessionKey) return;
    if (Date.parse(selected.start) <= Date.now()) {
      this.patch({phase:'rejected', phone:'', message:'', accepted:false, error:'O horário selecionado já passou. Consulte novamente.'}); return;
    }
    try {
      const body = validateAuthenticatedBookingRequest({serviceId:selected.serviceId, professionalId:selected.professionalId,
        start:selected.start, phone:state.phone || null, customerMessage:state.message || null});
      this.pending = Object.freeze({sessionKey:state.sessionKey, slug:selected.slug, key:this.makeKey(), body:Object.freeze(body)});
    } catch { this.patch({error:'Confira o telefone (DDD e número) e a mensagem de até 1000 caracteres. Utilize uma conexão segura.'}); return; }
    this.patch({phone:'', message:'', accepted:false});
    this.send(false);
  }
  retry(): void {
    if (this.current() && !this.state().busy && this.state().phase === 'uncertain' && this.pending) this.send(true);
  }
  returnToCatalog(): void {
    if (!this.current() || this.state().busy || this.pending || this.state().phase === 'receipt') return;
    this.patch({phase:'catalog', selection:null, slots:[], searched:false, phone:'', message:'', accepted:false, error:''});
  }
  private send(replay: boolean): void {
    const pending = this.pending;
    if (!pending || !this.current() || pending.sessionKey !== this.state().sessionKey) return;
    this.run(this.api.create(pending.slug, pending.key, pending.body, pending.sessionKey), receipt => {
      this.pending = null;
      this.patch({phase:'receipt', receipt, error:''});
    }, error => {
      if (!replay && error instanceof HttpErrorResponse && [400,403,404,409,429].includes(error.status)) {
        this.pending = null;
        const relationship = error.status === 409 && error.error?.code === 'CUSTOMER_RELATIONSHIP_REQUIRED';
        this.patch({phase:relationship?'relationship':'rejected', error:relationship
          ? 'Este estabelecimento requer uma vinculação segura antes do agendamento. Solicite o vínculo pela sua conta.'
          : error.status === 400 ? 'Confira os dados. No primeiro agendamento, o telefone é obrigatório.'
          : error.status === 409 ? 'O horário ou a solicitação entrou em conflito. Consulte a disponibilidade novamente.'
          : error.status === 429 ? 'Limite de tentativas atingido. Aguarde antes de tentar novamente.'
          : 'A solicitação foi recusada. Confira sua conta e a disponibilidade do estabelecimento.'});
        return;
      }
      // A rejection after an uncertain first submission cannot prove the first was rolled back.
      this.patch({phase:'uncertain', error:'Não foi possível confirmar o resultado. Repita a mesma solicitação ou consulte seus agendamentos antes de iniciar outra.'});
    });
  }
  private current(): boolean {
    const key = this.state().sessionKey;
    return !!key && key === this.portal.session()?.key;
  }
  private ready(phase: BookingPhase): boolean {
    return this.current() && !this.state().busy && !this.pending && this.state().phase === phase;
  }
  private patch(value: Partial<BookingState>): void { this.state.update(state => ({...state,...value})); }
  private stop(): void { this.active?.unsubscribe(); this.active = undefined; }
  private run<T>(source: Observable<T>, success: (value: T) => void, failure: (error: unknown) => void): void {
    const key = this.state().sessionKey;
    if (!this.current()) return;
    this.stop(); this.patch({busy:true, error:''});
    this.active = source.subscribe({
      next: value => { if (this.current() && this.state().sessionKey === key) { this.patch({busy:false}); success(value); } },
      error: error => { if (this.current() && this.state().sessionKey === key) { this.patch({busy:false}); failure(error); } }
    });
  }
}
