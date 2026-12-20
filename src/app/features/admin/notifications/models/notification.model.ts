export const NOTIFICATION_EVENTS = ['BOOKING_REQUESTED','BOOKING_CONFIRMED','BOOKING_CANCELLED','BOOKING_RESCHEDULED','BOOKING_REMINDER','PAYMENT_RECEIVED','PAYMENT_REFUNDED'] as const;
export const NOTIFICATION_CHANNELS = ['EMAIL','SMS'] as const;
export const NOTIFICATION_STATUSES = ['PENDING','PROCESSING','RETRY','SENT','FAILED','CANCELLED'] as const;
export const NOTIFICATION_REFERENCE_TYPES = ['BOOKING','PAYMENT','REFUND'] as const;
export const NOTIFICATION_OUTCOMES = ['SENT','RETRYABLE_FAILURE','PERMANENT_FAILURE','LEASE_EXPIRED','CANCELLED'] as const;
export type NotificationEvent = typeof NOTIFICATION_EVENTS[number];
export type NotificationChannel = typeof NOTIFICATION_CHANNELS[number];
export type NotificationStatus = typeof NOTIFICATION_STATUSES[number];
export type NotificationReferenceType = typeof NOTIFICATION_REFERENCE_TYPES[number];
export type NotificationOutcome = typeof NOTIFICATION_OUTCOMES[number];
export type NotificationArea = 'outbox'|'preferences'|'templates';
export const EVENT_LABELS: Readonly<Record<NotificationEvent,string>> = {
  BOOKING_REQUESTED:'Agendamento solicitado',BOOKING_CONFIRMED:'Agendamento confirmado',
  BOOKING_CANCELLED:'Agendamento cancelado',BOOKING_RESCHEDULED:'Agendamento reagendado',
  BOOKING_REMINDER:'Lembrete de agendamento',PAYMENT_RECEIVED:'Pagamento recebido',PAYMENT_REFUNDED:'Pagamento estornado'
};
export const CHANNEL_LABELS: Readonly<Record<NotificationChannel,string>> = {EMAIL:'E-mail',SMS:'SMS'};
export const STATUS_LABELS: Readonly<Record<NotificationStatus,string>> = {
  PENDING:'Pendente',PROCESSING:'Em processamento',RETRY:'Aguardando nova tentativa',SENT:'Enviado',FAILED:'Falha definitiva',CANCELLED:'Cancelado'
};
export const REFERENCE_LABELS: Readonly<Record<NotificationReferenceType,string>> = {BOOKING:'Agendamento',PAYMENT:'Pagamento',REFUND:'Estorno'};
export const OUTCOME_LABELS: Readonly<Record<NotificationOutcome,string>> = {
  SENT:'Enviado',RETRYABLE_FAILURE:'Falha temporária',PERMANENT_FAILURE:'Falha definitiva',LEASE_EXPIRED:'Prazo de processamento expirado',CANCELLED:'Cancelado'
};
export interface NotificationRecord {
  readonly id:string; readonly eventType:NotificationEvent; readonly channel:NotificationChannel;
  readonly referenceType:NotificationReferenceType; readonly referenceId:string; readonly referenceRevision:number|null;
  readonly templateId:string; readonly status:NotificationStatus; readonly attempts:number; readonly maxAttempts:number;
  readonly scheduledAt:string; readonly nextAttemptAt:string|null; readonly expiresAt:string|null; readonly sentAt:string|null;
  readonly finishedAt:string|null; readonly lastErrorCode:string|null; readonly createdAt:string; readonly updatedAt:string;
  readonly referenceRecordNumber:string|null;
}
export interface NotificationAttemptRecord {
  readonly id:string; readonly notificationId:string; readonly attemptNumber:number; readonly outcome:NotificationOutcome;
  readonly errorCode:string|null; readonly startedAt:string; readonly finishedAt:string;
}
export interface NotificationPreferenceRecord {
  readonly id:string; readonly eventType:NotificationEvent; readonly channel:NotificationChannel; readonly enabled:boolean;
  readonly reminderOffsetMinutes:number|null; readonly version:number; readonly createdAt:string; readonly updatedAt:string;
}
export interface NotificationTemplateRecord {
  readonly id:string; readonly eventType:NotificationEvent; readonly channel:NotificationChannel; readonly templateVersion:number;
  readonly subject:string|null; readonly body:string; readonly active:boolean; readonly createdAt:string; readonly updatedAt:string;
}
export interface NotificationPage<T> {readonly content:readonly T[]; readonly page:number; readonly size:number; readonly hasNext:boolean;}
export interface NotificationQuery {readonly page:number; readonly eventType?:NotificationEvent; readonly channel?:NotificationChannel; readonly status?:NotificationStatus;}
