import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { AUTHENTICATION_CONTEXT } from '../../../../core/auth/context/authentication-context';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS, TenantPermissionCode } from '../../../../core/auth/constants/tenant-permissions.constants';
import { FinancialReadService } from './financial-read.service';
import { FinancialView } from '../models/financial-read.model';

describe('FinancialReadService', () => {
  const url=environment.apiUrl+'/financial'; const id='11111111-1111-4111-8111-111111111111';
  let service: FinancialReadService; let http: HttpTestingController; let allowed: boolean;
  beforeEach(() => {
    allowed=true;
    TestBed.configureTestingModule({providers:[
      provideHttpClient(), provideHttpClientTesting(),FinancialReadService,
      {provide:TenantActionAuthorizationService,useValue:{canRead:(permission:TenantPermissionCode)=>allowed && permission===TENANT_PERMISSIONS.FINANCE_READ}}
    ]});
    service=TestBed.inject(FinancialReadService); http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  const empty={content:[],page:0,size:20,hasNext:false};
  it.each([
    ['receivables','/receivables'],['expenses','/expenses'],['categories','/expense-categories'],
    ['payments','/receivables/'+id+'/payments'],['refunds','/receivables/'+id+'/refunds'],['discounts','/receivables/'+id+'/discounts'],
    ['expense-payments','/expenses/'+id+'/payments'],['history','/expenses/'+id+'/history'],['reversals','/expense-payments/'+id+'/reversals']
  ] as const)('queries %s inside the tenant context',async (view:FinancialView,path:string)=>{
    const promise=firstValueFrom(service.page({view,page:0,parentId:id}));
    const req=http.expectOne(r=>r.url===url+path);
    expect(req.request.method).toBe('GET'); expect(req.request.params.keys().sort()).toEqual(['page','size']);
    expect(req.request.context.get(AUTHENTICATION_CONTEXT)).toBe('TENANT');
    req.flush(empty); expect((await promise).content).toEqual([]);
  });
  it('denies before network when unauthorized',async()=>{
    allowed=false; await expect(firstValueFrom(service.page({view:'receivables',page:0}))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('rejects responses after authorization is revoked',async()=>{
    const promise=firstValueFrom(service.page({view:'expenses',page:0}));
    const assertion=expect(promise).rejects.toThrow(); const req=http.expectOne(r=>r.url===url+'/expenses');
    allowed=false; req.flush(empty); await assertion;
  });
  it('validates child UUID before network',async()=>{
    await expect(firstValueFrom(service.page({view:'payments',page:0,parentId:'000001'}))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('rejects invalid pagination before network',async()=>{
    await expect(firstValueFrom(service.page({view:'categories',page:-1}))).rejects.toThrow(); http.expectNone(()=>true);
  });
  it('queries movements with inclusive and exclusive instants only',async()=>{
    const range={from:'2026-12-18T00:00:00.000Z',to:'2026-12-19T00:00:00.000Z'};
    const promise=firstValueFrom(service.page({view:'movements',page:0,range}));
    const req=http.expectOne(r=>r.url===url+'/cash-flow/movements');
    expect(req.request.params.get('from')).toBe(range.from);
    expect(req.request.params.get('to')).toBe(range.to);
    expect(req.request.params.keys().sort()).toEqual(['from','page','size','to']);
    req.flush(empty); await promise;
  });
  it('rejects invalid period before network',async()=>{
    await expect(firstValueFrom(service.summary({from:'invalid',to:'invalid'}))).rejects.toThrow(); http.expectNone(()=>true);
  });
});
