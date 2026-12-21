import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { defer, map, Observable, take, throwIfEmpty, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/services/auth';
import { withAuthenticationContext } from '../../../core/auth/context/authentication-context';
import type { CustomerLinkConfirmation, CustomerLinkDetails, CustomerLinkRequest, CustomerPortalBooking, CustomerPortalPage,
  CustomerPortalPayment, CustomerPortalProfile, CustomerPortalSession, CustomerPortalSpa } from '../models/customer-portal.model';
import { customerId, customerLinkSlug, validateCustomerBooking, validateCustomerLinkConfirmation, validateCustomerLinkDetails,
  validateCustomerLinkRequest, validateCustomerPage, validateCustomerPagination, validateCustomerPayment,
  validateCustomerProfile, validateCustomerSpa } from '../validators/customer-portal.validator';

@Injectable({providedIn:'root'})
export class CustomerPortalService {
  private readonly auth=inject(AuthService);
  private readonly http=inject(HttpClient);
  private readonly base=environment.apiUrl+'/customer';

  session(): CustomerPortalSession | null {
    const user=this.auth.user('CUSTOMER');
    if (!this.auth.isAuthenticated('CUSTOMER') || !user || user.context!=='CUSTOMER'
      || user.role!=='CUSTOMER' || user.tenantId!==null) return null;
    try {
      const userId=customerId(user.userId),generation=this.auth.generation('CUSTOMER');
      return {userId,generation,key:userId+':'+generation};
    } catch { return null; }
  }
  private request<T>(create: () => Observable<HttpResponse<unknown>>, status: number,
    parse: (value: unknown, session: CustomerPortalSession) => T): Observable<T> {
    return defer(() => {
      const session=this.session();
      if (!session) throw new Error('Sessão do cliente indisponível.');
      return create().pipe(timeout(30000),take(1),throwIfEmpty(()=>new Error('Resposta vazia.')),map(response=>{
        if (this.session()?.key!==session.key || response.status!==status) throw new Error('Resposta ou sessão inválida.');
        return parse(response.body,session);
      }));
    });
  }
  private options(params=new HttpParams()) {
    return {context:withAuthenticationContext('CUSTOMER'),params,observe:'response' as const};
  }
  private params(page: number,size: number,tenantId?: string): HttpParams {
    validateCustomerPagination(page,size);
    let params=new HttpParams().set('page',page).set('size',size);
    if(tenantId!==undefined) params=params.set('tenantId',customerId(tenantId));
    return params;
  }
  profile(): Observable<CustomerPortalProfile> {
    return this.request(()=>this.http.get<unknown>(this.base+'/me',this.options()),200,
      (value,session)=>validateCustomerProfile(value,session.userId));
  }
  spas(page: number,size: number): Observable<CustomerPortalPage<CustomerPortalSpa>> {
    return this.request(()=>this.http.get<unknown>(this.base+'/spas',this.options(this.params(page,size))),200,
      value=>validateCustomerPage(value,page,size,validateCustomerSpa,row=>row.tenantId));
  }
  bookings(page: number,size: number,tenantId?: string): Observable<CustomerPortalPage<CustomerPortalBooking>> {
    return this.request(()=>this.http.get<unknown>(this.base+'/bookings',this.options(this.params(page,size,tenantId))),200,
      value=>validateCustomerPage(value,page,size,row=>validateCustomerBooking(row,undefined,tenantId),row=>row.id));
  }
  booking(id: string,tenantId: string): Observable<CustomerPortalBooking> {
    return this.request(()=>{customerId(tenantId);return this.http.get<unknown>(this.base+'/bookings/'+customerId(id),this.options());},200,
      value=>validateCustomerBooking(value,id,tenantId));
  }
  payments(page: number,size: number,tenantId?: string): Observable<CustomerPortalPage<CustomerPortalPayment>> {
    return this.request(()=>this.http.get<unknown>(this.base+'/payments',this.options(this.params(page,size,tenantId))),200,
      value=>validateCustomerPage(value,page,size,row=>validateCustomerPayment(row,undefined,tenantId),row=>row.id));
  }
  payment(id: string,tenantId: string): Observable<CustomerPortalPayment> {
    return this.request(()=>{customerId(tenantId);return this.http.get<unknown>(this.base+'/payments/'+customerId(id),this.options());},200,
      value=>validateCustomerPayment(value,id,tenantId));
  }
  createLink(slug: string): Observable<CustomerLinkRequest> {
    return this.request(()=>this.http.post<unknown>(this.base+'/link-requests',
      {spaSlug:customerLinkSlug(slug)},this.options()),202,validateCustomerLinkRequest);
  }
  linkDetails(requestId: string,expectedTenant?: string): Observable<CustomerLinkDetails> {
    return this.request(()=>{if(expectedTenant!==undefined)customerId(expectedTenant);return this.http.get<unknown>(this.base+'/link-requests/'+customerId(requestId),this.options());},200,
      value=>validateCustomerLinkDetails(value,requestId,expectedTenant));
  }
  cancelLink(requestId: string): Observable<void> {
    return this.request(()=>this.http.delete<unknown>(this.base+'/link-requests/'+customerId(requestId),this.options()),204,()=>undefined);
  }
  confirmLink(requestId: string,tenantId: string): Observable<CustomerLinkConfirmation> {
    return this.request(()=>{customerId(tenantId);return this.http.post<unknown>(this.base+'/link-requests/'+customerId(requestId)+'/confirm',
      null,this.options());},200,value=>validateCustomerLinkConfirmation(value,tenantId));
  }
}
