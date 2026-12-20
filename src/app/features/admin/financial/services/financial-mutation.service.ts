import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { defer, map, Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { withAuthenticationContext } from '../../../../core/auth/context/authentication-context';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { FinancialMutationCommand, FinancialMutationResult, financialActionPermissions } from '../models/financial-mutation.model';
import { prepareFinancialMutation, validateFinancialMutationResponse } from '../validators/financial-mutation.validator';

@Injectable()
export class FinancialMutationService {
  private readonly http = inject(HttpClient);
  private readonly authorization = inject(TenantActionAuthorizationService);
  private readonly endpoint = environment.apiUrl + '/financial';

  execute(command: FinancialMutationCommand): Observable<FinancialMutationResult> {
    return defer(() => {
      const permissions = financialActionPermissions(command.action);
      if (!this.authorization.canExecute(permissions)) throw new Error('Operação financeira não autorizada.');
      const request = prepareFinancialMutation(command);
      const headers = request.key ? new HttpHeaders({'Idempotency-Key':request.key}) : new HttpHeaders();
      return this.http.request<unknown>(request.method,this.endpoint+request.path,{
        body:request.body,headers,context:withAuthenticationContext('TENANT'),observe:'response'
      }).pipe(map(response => {
        if (!this.authorization.canExecute(permissions)) throw new Error('Sessão ou permissão financeira alterada.');
        const replayed = request.hasReplayHeader && response.headers.get('Idempotency-Replayed') === 'true';
        const expectedStatus = replayed || !request.created ? 200 : 201;
        if (response.status !== expectedStatus || (request.hasReplayHeader && response.headers.get('Idempotency-Replayed') !== String(replayed))) {
          throw new Error('Resposta financeira inconclusiva.');
        }
        return Object.freeze({row:validateFinancialMutationResponse(response.body,request,command.action),replayed});
      }));
    });
  }
}
