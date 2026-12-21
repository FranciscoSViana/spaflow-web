import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subscription } from 'rxjs';
import type { PublicBookingStatus } from '../models/public-booking.model';
import type { PublicSlot } from '../models/public-catalog.model';
import type { PublicBookingAccessCredential, PublicBookingRescheduleAvailability, PublicBookingRescheduleRequest, PublicManagedBooking } from '../models/public-booking-management.model';
import { PublicBookingManagementService } from '../services/public-booking-management.service';
import { tenantDate, validatePublicId, validatePublicSlug } from '../validators/public-catalog.validator';
import { validateOtp } from '../validators/public-booking.validator';
import { shiftPublicDate, validateAccessContact, validateBookingDateRange, validateCancellationRequest, validateRescheduleRequest } from '../validators/public-booking-management.validator';

type Step = 'identify' | 'otp' | 'authorized';
type Operation = 'cancel' | 'reschedule' | null;
type Pending = Readonly<{ kind: 'cancel'; bookingId: string; slug: string; reason: string | null }>
  | Readonly<{ kind: 'reschedule'; bookingId: string; slug: string; key: string; body: PublicBookingRescheduleRequest }>;

const STATUS_LABELS: Record<PublicBookingStatus, string> = {
  PENDING_CONFIRMATION: 'Aguardando confirmação', CONFIRMED: 'Confirmado', CANCELLED: 'Cancelado',
  COMPLETED: 'Concluído', NO_SHOW: 'Não compareceu', EXPIRED: 'Expirado'
};
const UNCERTAIN = 'O resultado da operação não foi confirmado. Repita a mesma solicitação; não inicie outra alteração.';
const EXPIRED = 'Seu acesso terminou. Verifique o contato novamente para consultar o agendamento.';

export class PublicBookingManagementFlow {
  readonly step = signal<Step>('identify');
  readonly busy = signal(false);
  readonly pending = signal(false);
  readonly bookingReference = signal('');
  readonly contact = signal('');
  readonly code = signal('');
  readonly details = signal<PublicManagedBooking | null>(null);
  readonly availability = signal<PublicBookingRescheduleAvailability | null>(null);
  readonly operation = signal<Operation>(null);
  readonly reason = signal('');
  readonly accepted = signal(false);
  readonly from = signal('');
  readonly to = signal('');
  readonly selectedSlot = signal<PublicSlot | null>(null);
  readonly notice = signal('');
  readonly error = signal('');
  readonly accessExpiresAt = signal<string | null>(null);
  readonly today = signal('');
  readonly lastDay = signal('');
  private slug = '';
  private bookingId = '';
  private verifiedContact = '';
  private verificationId = '';
  private credential: PublicBookingAccessCredential | null = null;
  private outstanding: Pending | null = null;
  private request?: Subscription;
  private expiryTimer?: ReturnType<typeof setTimeout>;

  constructor(private readonly api: PublicBookingManagementService) {}

  open(slug: string): void {
    this.reset();
    try { this.slug = validatePublicSlug(slug); }
    catch { this.error.set('O estabelecimento informado é inválido.'); }
  }

  reset(): void {
    this.stopRequest();
    this.clearExpiry();
    this.slug = '';
    this.bookingId = '';
    this.verifiedContact = '';
    this.verificationId = '';
    this.credential = null;
    this.outstanding = null;
    this.pending.set(false);
    this.step.set('identify');
    this.bookingReference.set('');
    this.contact.set('');
    this.code.set('');
    this.accessExpiresAt.set(null);
    this.clearDetails();
    this.notice.set('');
    this.error.set('');
  }
  endAccess(): void {
    if (this.busy() || this.pending()) return;
    const slug = this.slug;
    this.open(slug);
  }
  hasPendingOperation(): boolean { return this.outstanding !== null; }

  requestCode(): void {
    if (!this.slug || this.step() !== 'identify' || this.busy()) return;
    try {
      const id = validatePublicId(this.bookingReference().trim()).toLowerCase();
      if (this.outstanding && this.outstanding.bookingId !== id) throw new Error();
      const { contact } = validateAccessContact(this.contact());
      this.bookingId = id;
      this.verifiedContact = contact;
      this.run(this.api.requestAccess(this.slug, id, contact), result => {
        this.verificationId = result.verificationId;
        this.bookingReference.set(id);
        this.contact.set('');
        this.code.set('');
        this.step.set('otp');
        this.notice.set('Se os dados corresponderem à reserva, você receberá um código no contato informado.');
      }, err => this.verificationFailure(err));
    } catch { this.error.set('Informe a referência de acesso e o e-mail ou telefone com DDI utilizado na reserva.'); }
  }

  verifyCode(): void {
    if (this.step() !== 'otp' || this.busy() || !this.verificationId) return;
    try {
      const code = validateOtp(this.code());
      this.code.set('');
      this.run(this.api.verifyAccess(this.slug, this.bookingId, this.verificationId, code), result => {
        this.verificationId = '';
        this.verifiedContact = '';
        this.contact.set('');
        this.credential = result;
        this.accessExpiresAt.set(result.expiresAt);
        this.step.set('authorized');
        this.scheduleExpiry();
        if (this.pending()) this.notice.set('Acesso renovado. Repita a solicitação pendente para recuperar o resultado.');
        else this.refresh();
      }, err => this.verificationFailure(err));
    } catch { this.error.set('Informe o código de seis dígitos.'); }
  }
  resendCode(): void {
    if (this.step() !== 'otp' || this.busy() || !this.verificationId || !this.verifiedContact) return;
    this.code.set('');
    this.run(this.api.resendAccess(this.slug, this.bookingId, this.verificationId, this.verifiedContact), () => {
      this.notice.set('Se os dados corresponderem à reserva, um novo código será enviado quando permitido.');
    }, err => this.verificationFailure(err));
  }
  changeContact(): void {
    if (this.busy() || this.step() !== 'otp') return;
    this.verifiedContact = '';
    this.verificationId = '';
    this.contact.set('');
    this.code.set('');
    this.step.set('identify');
    this.notice.set('');
    this.error.set('');
  }

  refresh(message = ''): void {
    if (this.pending() || this.busy()) return;
    const token = this.activeToken();
    if (!token) return;
    this.clearDetails();
    this.run(this.api.find(this.slug, this.bookingId, token), result => {
      this.details.set(result);
      this.today.set(tenantDate(new Date(), result.timezone));
      this.lastDay.set(shiftPublicDate(this.today(), 90));
      this.from.set(this.today());
      this.to.set(this.today());
      this.notice.set(message);
    }, err => {
      this.readFailure(err);
      if (message) this.notice.set(message);
    });
  }
  chooseOperation(kind: Exclude<Operation, null>): void {
    if (this.busy() || this.pending() || !this.activeToken()) return;
    const booking = this.details();
    if (!booking || (kind === 'cancel' ? !booking.actions.canCancel : !booking.actions.canReschedule)) return;
    this.clearOperation();
    this.operation.set(kind);
    this.from.set(tenantDate(new Date(), booking.timezone));
    this.to.set(this.from());
    this.error.set('');
    this.notice.set('');
  }
  closeOperation(): void {
    if (this.busy() || this.pending()) return;
    this.clearOperation();
    this.error.set('');
  }
  changeRange(from: string, to: string): void {
    if (this.busy() || this.pending() || this.operation() !== 'reschedule') return;
    this.from.set(from);
    this.to.set(to);
    this.clearAvailability();
  }
  searchAvailability(): void {
    if (this.busy() || this.pending() || this.operation() !== 'reschedule') return;
    const token = this.activeToken();
    const booking = this.details();
    if (!token || !booking?.actions.canReschedule) return;
    this.clearAvailability();
    try {
      const range = validateBookingDateRange(this.from(), this.to(), booking.timezone);
      this.run(this.api.availability(this.slug, booking, token, range), result => this.availability.set(result), err => {
        // Includes stale revision or malformed/inconsistent availability; require fresh details.
        this.clearDetails();
        this.readFailure(err);
      });
    } catch { this.error.set('Escolha um período de até sete dias, a partir de hoje e dentro dos próximos 90 dias.'); }
  }
  selectSlot(start: string): void {
    if (this.busy() || this.pending() || this.operation() !== 'reschedule' || !this.activeToken()) return;
    const slot = this.availability()?.days.flatMap(day => day.slots).find(item => item.start === start);
    if (!slot || Date.parse(slot.start) <= Date.now()) return;
    this.selectedSlot.set(slot);
    this.accepted.set(false);
  }
  confirmCancellation(): void {
    if (this.busy() || this.pending() || this.operation() !== 'cancel' || !this.accepted()) return;
    const token = this.activeToken();
    const booking = this.details();
    if (!token || !booking?.actions.canCancel) return;
    try {
      const body = validateCancellationRequest(this.reason());
      this.outstanding = Object.freeze({ kind:'cancel', slug:this.slug, bookingId:this.bookingId, reason:body.reason });
      this.pending.set(true);
      this.sendPending(token, false);
    } catch { this.error.set('O motivo deve conter até 500 caracteres.'); }
  }
  confirmReschedule(): void {
    if (this.busy() || this.pending() || this.operation() !== 'reschedule' || !this.accepted()) return;
    const token = this.activeToken();
    const booking = this.details();
    const slot = this.selectedSlot();
    const available = this.availability();
    if (!token || !booking?.actions.canReschedule || !slot || !available
      || available.scheduleRevision !== booking.scheduleRevision || Date.parse(available.currentStart) !== Date.parse(booking.start)
      || !available.days.some(day => day.slots.some(item => item.start === slot.start && item.end === slot.end))
      || Date.parse(slot.start) <= Date.now()) return;
    try {
      const body = Object.freeze(validateRescheduleRequest({ expectedStart:booking.start,
        expectedScheduleRevision:booking.scheduleRevision, start:slot.start, reason:this.reason() }));
      this.outstanding = Object.freeze({ kind:'reschedule', slug:this.slug, bookingId:this.bookingId,
        key:globalThis.crypto.randomUUID(), body });
      this.pending.set(true);
      this.sendPending(token, false);
    } catch { this.error.set('Confira o motivo, o horário e a conexão segura antes de tentar novamente.'); }
  }
  retry(): void {
    if (this.busy() || !this.outstanding) return;
    const token = this.activeToken();
    if (!token) return;
    this.sendPending(token, true);
  }
  statusLabel(status: PublicBookingStatus): string { return STATUS_LABELS[status]; }

  checkExpiry(): void {
    if (this.credential && Date.parse(this.credential.expiresAt) <= Date.now()) this.expire();
  }

  private sendPending(token: string, replay: boolean): void {
    const intent = this.outstanding;
    if (!intent || intent.slug !== this.slug || intent.bookingId !== this.bookingId) return;
    this.clearDetails();
    const source: Observable<unknown> = intent.kind === 'cancel'
      ? this.api.cancel(intent.slug, intent.bookingId, token, intent.reason)
      : this.api.reschedule(intent.slug, intent.bookingId, token, intent.key, intent.body);
    this.run(source, () => {
      this.outstanding = null;
      this.pending.set(false);
      // Replay can return a historical result. Always reload the authoritative current state.
      this.refresh(intent.kind === 'cancel' ? 'Cancelamento confirmado.' : 'Reagendamento confirmado.');
    }, err => {
      const status = err instanceof HttpErrorResponse ? err.status : 0;
      if (!replay && [400,401,403,404,409,429].includes(status)) {
        this.outstanding = null;
        this.pending.set(false);
        if ([401,403,404].includes(status)) this.expire();
        else this.error.set(status === 409
          ? 'A operação não foi aceita. Consulte novamente o agendamento e os horários disponíveis.'
          : status === 429 ? 'Limite de tentativas atingido. Aguarde antes de consultar novamente.'
          : 'A operação não foi aceita. Consulte novamente o agendamento.');
      } else if ([401,403,404].includes(status)) {
        this.expire();
      } else {
        this.error.set(UNCERTAIN);
      }
    });
  }
  private clearDetails(): void {
    this.details.set(null);
    this.today.set('');
    this.lastDay.set('');
    this.from.set('');
    this.to.set('');
    this.clearOperation();
  }
  private clearOperation(): void {
    this.operation.set(null);
    this.reason.set('');
    this.clearAvailability();
  }
  private clearAvailability(): void {
    this.availability.set(null);
    this.selectedSlot.set(null);
    this.accepted.set(false);
  }
  private activeToken(): string | null {
    this.checkExpiry();
    return this.step() === 'authorized' ? this.credential?.accessToken ?? null : null;
  }
  private scheduleExpiry(): void {
    this.clearExpiry();
    if (!this.credential) return;
    const remaining = Date.parse(this.credential.expiresAt) - Date.now();
    if (remaining <= 0) { this.expire(); return; }
    this.expiryTimer = setTimeout(() => {
      this.checkExpiry();
      if (this.credential) this.scheduleExpiry();
    }, Math.min(remaining, 2147483647));
  }
  private clearExpiry(): void {
    if (this.expiryTimer !== undefined) clearTimeout(this.expiryTimer);
    this.expiryTimer = undefined;
  }
  private expire(): void {
    this.stopRequest();
    this.clearExpiry();
    this.credential = null;
    this.verificationId = '';
    this.verifiedContact = '';
    this.accessExpiresAt.set(null);
    this.clearDetails();
    this.bookingReference.set(this.bookingId);
    this.contact.set('');
    this.code.set('');
    this.step.set('identify');
    this.notice.set('');
    this.error.set(this.pending() ? EXPIRED + ' A solicitação pendente será preservada nesta página.' : EXPIRED);
  }
  private readFailure(err: unknown): void {
    const status = err instanceof HttpErrorResponse ? err.status : 0;
    if ([401,403,404].includes(status)) this.expire();
    else this.error.set(status === 429 ? 'Limite de consultas atingido. Aguarde antes de tentar novamente.'
      : 'Não foi possível obter dados atualizados. Consulte o agendamento novamente.');
  }
  private verificationFailure(err: unknown): void {
    this.error.set(err instanceof HttpErrorResponse && err.status === 429
      ? 'Limite de tentativas atingido. Aguarde antes de tentar novamente.'
      : 'Não foi possível concluir a verificação. Confira os dados ou solicite outro código quando permitido.');
  }
  private stopRequest(): void {
    this.request?.unsubscribe();
    this.request = undefined;
    this.busy.set(false);
  }
  private run<T>(source: Observable<T>, onSuccess: (result: T) => void, onError: (error: unknown) => void): void {
    this.stopRequest();
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    // Assign the wrapper before subscribing: synchronous emission may start the next request.
    const tracked = new Subscription();
    this.request = tracked;
    tracked.add(source.subscribe({
      next: result => { this.busy.set(false); onSuccess(result); },
      error: err => { this.busy.set(false); onError(err); }
    }));
  }
}
