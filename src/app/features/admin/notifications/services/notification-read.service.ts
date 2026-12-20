import { Injectable,inject } from '@angular/core';
import { HttpClient,HttpParams } from '@angular/common/http';
import { defer,map,Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { withAuthenticationContext } from '../../../../core/auth/context/authentication-context';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS,TenantPermissionCode } from '../../../../core/auth/constants/tenant-permissions.constants';
import { NotificationQuery,NotificationRecord,NotificationPage,NotificationAttemptRecord,NotificationPreferenceRecord,NotificationTemplateRecord,
  NotificationEvent,NotificationChannel,NOTIFICATION_EVENTS,NOTIFICATION_CHANNELS,NOTIFICATION_STATUSES } from '../models/notification.model';
import { notificationId,validateNotification,validateAttempt,validatePreferences,validateTemplate,validateNotificationPage } from '../validators/notification-response.validator';

@Injectable()
export class NotificationReadService {
  private readonly http=inject(HttpClient);
  private readonly auth=inject(TenantActionAuthorizationService);
  private readonly endpoint=environment.apiUrl+'/notifications';
  private readonly size=20;
  private get<T>(permission:TenantPermissionCode,path:()=>string,params:()=>HttpParams,validate:(value:unknown)=>T):Observable<T>{
    return defer(()=>{
      if(!this.auth.canRead(permission))throw new Error('Consulta de notificações não autorizada.');
      return this.http.get<unknown>(this.endpoint+path(),{params:params(),context:withAuthenticationContext('TENANT')}).pipe(map(value=>{
        if(!this.auth.canRead(permission))throw new Error('Autorização alterada.');
        return validate(value);
      }));
    });
  }
  private pagination(page:number):HttpParams{
    if(!Number.isSafeInteger(page)||page<0||page>5000)throw new Error('Página inválida.');
    return new HttpParams().set('page',page).set('size',this.size);
  }
  list(q:NotificationQuery):Observable<NotificationPage<NotificationRecord>>{
    return this.get(TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ,()=>'',()=>{
      let params=this.pagination(q.page);
      if(q.eventType!==undefined){if(!NOTIFICATION_EVENTS.includes(q.eventType))throw new Error('Evento inválido.');params=params.set('eventType',q.eventType);}
      if(q.channel!==undefined){if(!NOTIFICATION_CHANNELS.includes(q.channel))throw new Error('Canal inválido.');params=params.set('channel',q.channel);}
      if(q.status!==undefined){if(!NOTIFICATION_STATUSES.includes(q.status))throw new Error('Situação inválida.');params=params.set('status',q.status);}
      return params;
    },v=>validateNotificationPage(v,q.page,this.size,x=>validateNotification(x,undefined,q)));
  }
  detail(id:string):Observable<NotificationRecord>{
    return this.get(TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ,()=>'/'+notificationId(id),()=>new HttpParams(),v=>validateNotification(v,id));
  }
  attempts(id:string,page:number):Observable<NotificationPage<NotificationAttemptRecord>>{
    return this.get(TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ,()=>'/'+notificationId(id)+'/attempts',()=>this.pagination(page),
      v=>validateNotificationPage(v,page,this.size,x=>validateAttempt(x,id)));
  }
  preferences():Observable<readonly NotificationPreferenceRecord[]>{
    return this.get(TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_READ,()=>'/preferences',()=>new HttpParams(),validatePreferences);
  }
  templates(eventType:NotificationEvent,channel:NotificationChannel,page:number):Observable<NotificationPage<NotificationTemplateRecord>>{
    return this.get(TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_READ,()=>'/templates',()=>{
      if(!NOTIFICATION_EVENTS.includes(eventType)||!NOTIFICATION_CHANNELS.includes(channel))throw new Error('Filtro inválido.');
      return this.pagination(page).set('eventType',eventType).set('channel',channel);
    },v=>validateNotificationPage(v,page,this.size,x=>validateTemplate(x,eventType,channel)));
  }
}
