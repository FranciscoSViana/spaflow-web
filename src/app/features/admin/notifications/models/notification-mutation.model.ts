import { NotificationChannel,NotificationEvent,NotificationPreferenceRecord,NotificationTemplateRecord } from './notification.model';

export type NotificationMutationCommand =
  | { readonly action:'savePreference'; readonly eventType:NotificationEvent; readonly channel:NotificationChannel;
      readonly enabled:boolean; readonly reminderOffsetMinutes:number|null; readonly current:NotificationPreferenceRecord|null }
  | { readonly action:'createTemplate'; readonly eventType:NotificationEvent; readonly channel:NotificationChannel; readonly subject:string|null; readonly body:string }
  | { readonly action:'activateTemplate'|'deactivateTemplate'; readonly template:NotificationTemplateRecord };

export type NotificationMutationDraft =
  | { readonly kind:'preference'; readonly current:NotificationPreferenceRecord|null }
  | { readonly kind:'create'; readonly eventType:NotificationEvent; readonly channel:NotificationChannel }
  | { readonly kind:'activate'|'deactivate'; readonly template:NotificationTemplateRecord };

export interface NotificationMutationRequest {
  readonly method:'PUT'|'POST'|'PATCH';
  readonly path:string;
  readonly body:Readonly<Record<string,unknown>>|null;
  readonly expectedStatus:200|201;
}
