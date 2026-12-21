import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subscription } from 'rxjs';
import { CreatePublicBookingRequest, PublicBookingResponse, PublicBookingSelection, PublicBookingStatus, PublicVerificationChannel, VerifyPublicCustomerResponse } from '../models/public-booking.model';
import { PublicBookingService } from '../services/public-booking.service';
import { validateContact, validateCreateBooking, validateOtp } from '../validators/public-booking.validator';

type BookingStep = 'contact' | 'otp' | 'review' | 'uncertain' | 'rejected' | 'receipt';
interface PendingBooking {
  readonly slug: string;
  readonly key: string;
  readonly body: CreatePublicBookingRequest;
}

const STATUS_LABELS: Record<PublicBookingStatus, string> = {
  PENDING_CONFIRMATION: 'Aguardando confirmação', CONFIRMED: 'Confirmado',
  CANCELLED: 'Cancelado', COMPLETED: 'Concluído', NO_SHOW: 'Não compareceu', EXPIRED: 'Expirado'
};

export class PublicBookingFlow {
  readonly selection = signal<PublicBookingSelection | null>(null);
  readonly step = signal<BookingStep>('contact');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly fullName = signal('');
  readonly email = signal('');
  readonly phone = signal('');
  readonly channel = signal<PublicVerificationChannel>('EMAIL');
  readonly code = signal('');
  readonly message = signal('');
  readonly accepted = signal(false);
  readonly receipt = signal<PublicBookingResponse | null>(null);
  private verificationId: string | null = null;
  private verified: VerifyPublicCustomerResponse | null = null;
  private pending: PendingBooking | null = null;
  private request?: Subscription;

  constructor(private readonly api: PublicBookingService) {}

  open(selection: PublicBookingSelection): void {
    if (this.selection() || Date.parse(selection.start) <= Date.now()) return;
    this.reset();
    this.selection.set({ ...selection });
  }
  hasPendingBooking(): boolean { return this.pending !== null; }
  canClose(): boolean { return !this.busy() && this.step() !== 'uncertain'; }
  reset(): void {
    this.request?.unsubscribe();
    this.request = undefined;
    this.verificationId = null;
    this.verified = null;
    this.pending = null;
    this.selection.set(null);
    this.step.set('contact');
    this.busy.set(false);
    this.error.set('');
    this.notice.set('');
    this.fullName.set('');
    this.email.set('');
    this.phone.set('');
    this.channel.set('EMAIL');
    this.code.set('');
    this.message.set('');
    this.accepted.set(false);
    this.receipt.set(null);
  }
  requestCode(): void {
    const selected = this.selection();
    if (!selected || this.busy() || this.step() !== 'contact') return;
    try {
      if (Date.parse(selected.start) <= Date.now()) {
        this.error.set('O horário selecionado já passou. Volte e consulte os horários novamente.');
        return;
      }
      const body = validateContact({ fullName: this.fullName(), email: this.email(), phone: this.phone(), channel: this.channel() });
      this.run(this.api.start(selected.slug, body), result => {
        this.verificationId = result.verificationId;
        this.fullName.set(''); this.email.set(''); this.phone.set('');
        this.step.set('otp');
        this.notice.set('Envio solicitado. Consulte seu ' + (result.channel === 'EMAIL' ? 'e-mail' : 'SMS') + ' para obter o código.');
      }, err => this.error.set(this.verificationError(err)));
    } catch { this.error.set('Informe nome, e-mail válido e telefone com código do país (ex.: +5511999999999).'); }
  }
  verifyCode(): void {
    const selected = this.selection();
    if (!selected || !this.verificationId || this.busy() || this.step() !== 'otp') return;
    try {
      const code = validateOtp(this.code());
      this.code.set('');
      this.run(this.api.verify(selected.slug, this.verificationId, code), result => {
        this.verified = result;
        this.verificationId = null;
        this.step.set('review');
      }, err => this.error.set(this.verificationError(err)));
    } catch { this.error.set('Informe o código de seis dígitos.'); }
  }
  resendCode(): void {
    const selected = this.selection();
    if (!selected || !this.verificationId || this.busy() || this.step() !== 'otp') return;
    this.code.set('');
    this.run(this.api.resend(selected.slug, this.verificationId), () => {
      this.notice.set('Novo envio solicitado. Utilize o código mais recente.');
    }, err => this.error.set(this.verificationError(err)));
  }
  confirm(): void {
    const selected = this.selection();
    if (!selected || !this.verified || this.busy() || this.step() !== 'review' || !this.accepted() || this.pending) return;
    if (Date.parse(this.verified.tokenExpiresAt) <= Date.now() || Date.parse(selected.start) <= Date.now()) {
      this.verified = null;
      this.step.set('rejected');
      this.error.set('A verificação ou o horário expirou. Volte e consulte os horários novamente.');
      return;
    }
    try {
      const body = validateCreateBooking({ verificationToken: this.verified.verificationToken,
        serviceId: selected.serviceId, professionalId: selected.professionalId, start: selected.start,
        customerMessage: this.message().trim() || null });
      this.pending = { slug: selected.slug, key: globalThis.crypto.randomUUID(), body: Object.freeze(body) };
    } catch {
      this.error.set('Não foi possível preparar a solicitação. Confira os dados e utilize uma conexão segura.');
      return;
    }
    this.verified = null;
    this.message.set('');
    this.accepted.set(false);
    this.sendPending(false);
  }
  retry(): void {
    if (this.step() !== 'uncertain' || this.busy() || !this.pending) return;
    this.sendPending(true);
  }
  statusLabel(status: PublicBookingStatus): string { return STATUS_LABELS[status]; }

  private sendPending(replay: boolean): void {
    const pending = this.pending;
    if (!pending) return;
    this.run(this.api.create(pending.slug, pending.key, pending.body), result => {
      this.pending = null;
      this.receipt.set(result);
      this.step.set('receipt');
    }, err => {
      // After an ambiguous transport or server failure, no new key/body may be created.
      // A later rejection (even auth/expiry) cannot establish the result of the first call.
      if (!replay && err instanceof HttpErrorResponse && [400, 403, 404, 409, 429].includes(err.status)) {
        this.pending = null;
        this.step.set('rejected');
        this.error.set(err.status === 409
          ? 'A solicitação foi recusada por conflito de horário ou cadastro. Consulte os horários novamente.'
          : err.status === 429 ? 'Limite de tentativas atingido. Aguarde antes de solicitar novamente.'
          : 'A solicitação foi recusada. Consulte os horários e inicie uma nova verificação.');
      } else {
        this.step.set('uncertain');
        this.error.set('Não foi possível confirmar o resultado. Repita a mesma solicitação ou consulte o estabelecimento antes de tentar outro agendamento.');
      }
    });
  }
  private verificationError(error: unknown): string {
    return error instanceof HttpErrorResponse && error.status === 429
      ? 'Limite de tentativas atingido. Aguarde antes de tentar novamente.'
      : 'Não foi possível concluir a verificação. Confira os dados ou solicite um novo código quando permitido.';
  }
  private run<T>(source: Observable<T>, onSuccess: (result: T) => void, onError: (error: unknown) => void): void {
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    this.request = source.subscribe({
      next: result => { this.busy.set(false); onSuccess(result); },
      error: error => { this.busy.set(false); onError(error); }
    });
  }
}
