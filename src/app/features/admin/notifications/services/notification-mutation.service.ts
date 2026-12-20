import { Injectable,inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { defer,map,Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { withAuthenticationContext } from '../../../../core/auth/context/authentication-context';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS } from '../../../../core/auth/constants/tenant-permissions.constants';
import { NotificationMutationCommand } from '../models/notification-mutation.model';
import { NotificationPreferenceRecord,NotificationTemplateRecord } from '../models/notification.model';
import { prepareNotificationMutation,validateNotificationMutationResponse } from '../validators/notification-mutation.validator';

@Injectable()
export class NotificationMutationService {
  private readonly http=inject(HttpClient);
  private readonly authorization=inject(TenantActionAuthorizationService);
  private readonly endpoint=environment.apiUrl+'/notifications';

  execute(command:NotificationMutationCommand):Observable<NotificationPreferenceRecord|NotificationTemplateRecord>{
    return defer(()=>{
      const preference=command.action==='savePreference';
      const read=preference?TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_READ:TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_READ;
      const manage=preference?TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_MANAGE:TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_MANAGE;
      const permitted=()=>this.authorization.canRead(read)&&this.authorization.canRead(manage);
      if(!permitted())throw new Error('Alteração de notificações não autorizada.');
      const request=prepareNotificationMutation(command);
      // Criação de modelo não possui chave de idempotência no backend. Nunca repetir automaticamente.
      return this.http.request<unknown>(request.method,this.endpoint+request.path,{
        body:request.body,context:withAuthenticationContext('TENANT'),observe:'response'
      }).pipe(map(response=>{
        if(!permitted()||response.status!==request.expectedStatus)throw new Error('Resultado da operação inconclusivo.');
        return validateNotificationMutationResponse(response.body,command);
      }));
    });
  }
}
