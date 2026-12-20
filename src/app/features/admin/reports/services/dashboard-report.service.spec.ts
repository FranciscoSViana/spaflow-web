import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController,provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach,afterEach,describe,it,expect } from 'vitest';
import { environment } from '../../../../../environments/environment';
import { AUTHENTICATION_CONTEXT } from '../../../../core/auth/context/authentication-context';
import { TENANT_PERMISSIONS as P,TenantPermissionCode } from '../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { DashboardReportService } from './dashboard-report.service';
import { DASHBOARD_REPORTS } from '../models/dashboard-report.model';
import { REPORT_QUERY,reportFixture } from '../tests/dashboard-report.fixture';

describe('DashboardReportService',()=>{
  let service:DashboardReportService,http:HttpTestingController,grants:readonly TenantPermissionCode[];
  const base=environment.apiUrl+'/dashboard';
  beforeEach(()=>{
    grants=[];
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),DashboardReportService,
      {provide:TenantActionAuthorizationService,useValue:{canRead:(p:TenantPermissionCode)=>grants.includes(p)}}]});
    service=TestBed.inject(DashboardReportService);
    http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  it.each(DASHBOARD_REPORTS)('reads $kind with exact parameters and tenant context',async definition=>{
    grants=[definition.permission];
    const pending=firstValueFrom(service.get(definition.kind,REPORT_QUERY));
    const req=http.expectOne(r=>r.url===base+definition.path);
    expect(req.request.method).toBe('GET');
    expect(req.request.body).toBeNull();
    expect(req.request.context.get(AUTHENTICATION_CONTEXT)).toBe('TENANT');
    const keys=definition.dated?['from','to']:[];
    if(definition.trend)keys.push('granularity');
    expect(req.request.params.keys().sort()).toEqual(keys.sort());
    for(const key of keys)expect(req.request.params.get(key)).toBe(REPORT_QUERY[key as keyof typeof REPORT_QUERY]);
    req.flush(reportFixture(definition.kind));
    expect((await pending).kind).toBe(definition.kind);
  });
  it('blocks an unauthorized financial report without HTTP',async()=>{
    grants=[P.FINANCE_READ];
    await expect(firstValueFrom(service.get('financialSummary',REPORT_QUERY))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('blocks invalid period before HTTP',async()=>{
    grants=[P.DASHBOARD_OPERATIONAL_READ];
    await expect(firstValueFrom(service.get('bookingTrend',{...REPORT_QUERY,to:'2026-10-01'}))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('rejects authorization revocation before returning a response',async()=>{
    grants=[P.DASHBOARD_FINANCIAL_READ];
    const p=firstValueFrom(service.get('financialSummary',REPORT_QUERY)),rejected=expect(p).rejects.toThrow();
    const req=http.expectOne(r=>r.url===base+'/financial');
    grants=[];req.flush(reportFixture('financialSummary'));await rejected;
  });
  it('rejects malformed data and does not retry',async()=>{
    grants=[P.DASHBOARD_PERFORMANCE_READ];
    const p=firstValueFrom(service.get('customers',REPORT_QUERY)),rejected=expect(p).rejects.toThrow();
    http.expectOne(r=>r.url===base+'/customers/summary').flush({});await rejected;
    http.expectNone(()=>true);
  });
});
