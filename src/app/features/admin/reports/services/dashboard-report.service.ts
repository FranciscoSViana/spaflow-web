import { Injectable,inject } from '@angular/core';
import { HttpClient,HttpParams } from '@angular/common/http';
import { defer,map,Observable,take,throwIfEmpty,timeout } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { withAuthenticationContext } from '../../../../core/auth/context/authentication-context';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { DashboardReportKind,DashboardReportQuery,DashboardReportView,dashboardReportDefinition } from '../models/dashboard-report.model';
import { validateDashboardReport,validateDashboardReportQuery } from '../validators/dashboard-report.validator';

@Injectable()
export class DashboardReportService {
  private readonly http=inject(HttpClient);
  private readonly authorization=inject(TenantActionAuthorizationService);

  get(kind: DashboardReportKind, query: DashboardReportQuery): Observable<DashboardReportView> {
    const snapshot: DashboardReportQuery={...query};
    return defer(()=>{
      const definition=dashboardReportDefinition(kind);
      if(!this.authorization.canRead(definition.permission)) throw new Error('Consulta não autorizada.');
      validateDashboardReportQuery(kind,snapshot);
      let params=new HttpParams();
      if(definition.dated) params=params.set('from',snapshot.from).set('to',snapshot.to);
      if(definition.trend) params=params.set('granularity',snapshot.granularity);
      return this.http.get<unknown>(environment.apiUrl+'/dashboard'+definition.path,{
        params,context:withAuthenticationContext('TENANT')
      }).pipe(timeout(30000),take(1),throwIfEmpty(()=>new Error('Resposta vazia.')),map(value=>{
        if(!this.authorization.canRead(definition.permission)) throw new Error('Autorização alterada.');
        return validateDashboardReport(kind,snapshot,value);
      }));
    });
  }
}
