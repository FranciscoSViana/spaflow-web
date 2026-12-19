import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { defer, map, Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { withAuthenticationContext } from '../../../../core/auth/context/authentication-context';
import { TENANT_PERMISSIONS } from '../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { FinancialQuery, FinancialPage, FinancialRange, FinancialDetail, FinancialTotals } from '../models/financial-read.model';
import { financialId, normalizeFinancialPage, normalizeFinancialDetail, normalizeCashFlow } from '../validators/financial-read.validator';

@Injectable()
export class FinancialReadService {
  private readonly http=inject(HttpClient);
  private readonly authorization=inject(TenantActionAuthorizationService);
  private readonly endpoint=environment.apiUrl+'/financial';
  private require(): void {
    if (!this.authorization.canRead(TENANT_PERMISSIONS.FINANCE_READ)) throw new Error('Consulta financeira não autorizada.');
  }
  private get<T>(path: () => string, params: () => HttpParams, validate: (value: unknown) => T): Observable<T> {
    return defer(() => {
      this.require();
      return this.http.get<unknown>(this.endpoint+path(),{params:params(),context:withAuthenticationContext('TENANT')}).pipe(
        map(value => { this.require(); return validate(value); })
      );
    });
  }
  private period(range?: FinancialRange): HttpParams {
    if (!range) throw new Error('Informe o período.');
    const from=Date.parse(range.from),to=Date.parse(range.to);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from>=to || to-from>366*86400000) throw new Error('Período inválido.');
    return new HttpParams().set('from',new Date(from).toISOString()).set('to',new Date(to).toISOString());
  }
  page(q: FinancialQuery): Observable<FinancialPage> {
    const size=20;
    const path=(): string => {
      switch(q.view) {
        case 'receivables': return '/receivables';
        case 'expenses': return '/expenses';
        case 'categories': return '/expense-categories';
        case 'movements': return '/cash-flow/movements';
        case 'payments': case 'refunds': case 'discounts': return '/receivables/'+financialId(q.parentId)+'/'+q.view;
        case 'expense-payments': return '/expenses/'+financialId(q.parentId)+'/payments';
        case 'history': return '/expenses/'+financialId(q.parentId)+'/history';
        case 'reversals': return '/expense-payments/'+financialId(q.parentId)+'/reversals';
        default: throw new Error('Consulta inválida.');
      }
    };
    return this.get(path,() => {
      if (!Number.isSafeInteger(q.page) || q.page<0 || q.page>5000) throw new Error('Página inválida.');
      const params=q.view==='movements'?this.period(q.range):new HttpParams();
      return params.set('page',q.page).set('size',size);
    },value=>normalizeFinancialPage(value,q.view,q.page,size,q.parentId));
  }
  detail(view:'receivables'|'expenses',id:string):Observable<FinancialDetail> {
    return this.get(()=>'/'+view+'/'+financialId(id),()=>new HttpParams(),value=>normalizeFinancialDetail(value,view,id));
  }
  summary(range:FinancialRange):Observable<FinancialTotals> {
    return this.get(()=>'/cash-flow',()=>this.period(range),value=>normalizeCashFlow(value,range));
  }
}
