import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { AUTHENTICATION_CONTEXT } from '../../../../core/auth/context/authentication-context';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { TenantPermissionCode } from '../../../../core/auth/constants/tenant-permissions.constants';
import { FinancialMutationCommand, FinancialDraft, FinancialAction } from '../models/financial-mutation.model';
import { FinancialMutationService } from './financial-mutation.service';

describe('FinancialMutationService',()=>{
  const url=environment.apiUrl+'/financial';
  const id='11111111-1111-4111-8111-111111111111', key='22222222-2222-4222-8222-222222222222';
  const date='2026-01-01T12:00:00Z';
  const draft:FinancialDraft={amount:'12,34',method:'PIX',notes:'',reason:'Ajuste',occurredAt:'',name:'Insumos',description:'Material',supplierName:'',
    documentReference:'',competenceDate:'2026-01-01',dueDate:'2026-01-02'};
  const command=(action:FinancialAction):FinancialMutationCommand=>({action,targetId:id,key,draft});
  const payment={id:key,recordNumber:'4',receivableId:id,receivableRecordNumber:'3',amount:12.34,method:'PIX',source:'MANUAL',createdByActor:null,receivedAt:date};
  const category={id,recordNumber:'4',name:'Insumos',description:'Material',active:true,createdAt:date};
  let service:FinancialMutationService; let http:HttpTestingController; let allowed:boolean; let required:readonly TenantPermissionCode[];
  beforeEach(()=>{
    allowed=true; required=[];
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),FinancialMutationService,
      {provide:TenantActionAuthorizationService,useValue:{canExecute:(p:readonly TenantPermissionCode[])=>{required=p;return allowed;}}}
    ]});service=TestBed.inject(FinancialMutationService);http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  it('registers payment in tenant context with its exact permissions and idempotency header',async()=>{
    const promise=firstValueFrom(service.execute(command('payment')));
    const req=http.expectOne(url+'/receivables/'+id+'/payments');
    expect(req.request.method).toBe('POST'); expect(req.request.context.get(AUTHENTICATION_CONTEXT)).toBe('TENANT');
    expect(required).toEqual(['tenant.finance.read','tenant.finance.payment.execute']);
    expect(req.request.headers.get('Idempotency-Key')).toBe(key);
    expect(req.request.body).toEqual({amount:12.34,method:'PIX',notes:null,receivedAt:null});
    req.flush(payment,{status:201,statusText:'Created',headers:{'Idempotency-Replayed':'false'}});
    expect((await promise).replayed).toBe(false);
  });
  it('replays the same command using exactly the same key and body',async()=>{
    const original=command('payment');
    const first=firstValueFrom(service.execute(original));
    const assertion=expect(first).rejects.toBeDefined();
    const req=http.expectOne(url+'/receivables/'+id+'/payments'); const originalBody=req.request.body;
    req.flush(null,{status:503,statusText:'Unavailable'}); await assertion;
    const second=firstValueFrom(service.execute(original)); const replay=http.expectOne(url+'/receivables/'+id+'/payments');
    expect(replay.request.headers.get('Idempotency-Key')).toBe(key);
    expect(replay.request.body).toEqual(originalBody);
    replay.flush(payment,{status:200,statusText:'OK',headers:{'Idempotency-Replayed':'true'}});
    expect((await second).replayed).toBe(true);
  });
  it('does not send an unauthorized operation',async()=>{
    allowed=false; await expect(firstValueFrom(service.execute(command('refund')))).rejects.toThrow(); http.expectNone(()=>true);
  });
  it('does not send an invalid request',async()=>{
    await expect(firstValueFrom(service.execute({...command('payment'),targetId:'7'}))).rejects.toThrow(); http.expectNone(()=>true);
  });
  it('rejects an inconsistent replay header',async()=>{
    const promise=firstValueFrom(service.execute(command('payment'))); const assertion=expect(promise).rejects.toThrow();
    http.expectOne(url+'/receivables/'+id+'/payments').flush(payment,{status:201,statusText:'Created',headers:{'Idempotency-Replayed':'true'}});await assertion;
  });
  it('rejects missing replay contract',async()=>{
    const promise=firstValueFrom(service.execute(command('payment')));const assertion=expect(promise).rejects.toThrow();
    http.expectOne(url+'/receivables/'+id+'/payments').flush(payment,{status:201,statusText:'Created'});await assertion;
  });
  it('rejects a response after tenant authorization is lost',async()=>{
    const promise=firstValueFrom(service.execute(command('payment')));const assertion=expect(promise).rejects.toThrow();
    const req=http.expectOne(url+'/receivables/'+id+'/payments');allowed=false;
    req.flush(payment,{status:201,statusText:'Created',headers:{'Idempotency-Replayed':'false'}});await assertion;
  });
  it('creates categories without inventing an idempotency header',async()=>{
    const promise=firstValueFrom(service.execute(command('create-category')));
    const req=http.expectOne(url+'/expense-categories');expect(req.request.headers.has('Idempotency-Key')).toBe(false);
    req.flush(category,{status:201,statusText:'Created'});expect((await promise).row.recordNumber).toBe('4');
  });
  it('uses PUT to update a category',async()=>{
    const promise=firstValueFrom(service.execute(command('update-category')));const req=http.expectOne(url+'/expense-categories/'+id);
    expect(req.request.method).toBe('PUT');req.flush(category);expect((await promise).row.title).toBe('Insumos');
  });
  it('uses PATCH with no body for deactivation',async()=>{
    const promise=firstValueFrom(service.execute(command('deactivate-category')));const req=http.expectOne(url+'/expense-categories/'+id+'/deactivate');
    expect(req.request.method).toBe('PATCH');expect(req.request.body).toBe(null);req.flush({...category,active:false});
    expect((await promise).row.status).toBe('Inativa');
  });
  it('creates receivables with appointment identity and natural replay contract',async()=>{
    const promise=firstValueFrom(service.execute(command('create-receivable')));const req=http.expectOne(url+'/receivables');
    expect(req.request.body).toEqual({appointmentId:id});expect(req.request.headers.has('Idempotency-Key')).toBe(false);
    req.flush({id:key,recordNumber:'9',appointmentId:id,appointmentRecordNumber:'5',originalAmount:175,currency:'BRL',status:'OPEN',createdAt:date},
      {status:200,statusText:'OK',headers:{'Idempotency-Replayed':'true'}});
    expect((await promise).replayed).toBe(true);
  });
});
