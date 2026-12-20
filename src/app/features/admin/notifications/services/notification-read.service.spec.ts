import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController,provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach,afterEach,describe,it,expect } from 'vitest';
import { environment } from '../../../../../environments/environment';
import { AUTHENTICATION_CONTEXT } from '../../../../core/auth/context/authentication-context';
import { TENANT_PERMISSIONS,TenantPermissionCode } from '../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { NotificationReadService } from './notification-read.service';

describe('NotificationReadService',()=>{
  const url=environment.apiUrl+'/notifications',id='11111111-1111-4111-8111-111111111111';
  const empty={content:[],page:0,size:20,hasNext:false};
  let service:NotificationReadService,http:HttpTestingController,granted:readonly TenantPermissionCode[];
  beforeEach(()=>{
    granted=[];
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),NotificationReadService,
      {provide:TenantActionAuthorizationService,useValue:{canRead:(p:TenantPermissionCode)=>granted.includes(p)}}]});
    service=TestBed.inject(NotificationReadService);http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  it('queries outbox with only the requested filters',async()=>{
    granted=[TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ];
    const p=firstValueFrom(service.list({page:0,eventType:'BOOKING_REMINDER',channel:'EMAIL',status:'RETRY'}));
    const r=http.expectOne(x=>x.url===url);
    expect(r.request.method).toBe('GET');expect(r.request.context.get(AUTHENTICATION_CONTEXT)).toBe('TENANT');
    expect(r.request.params.keys().sort()).toEqual(['channel','eventType','page','size','status']);
    expect(r.request.params.get('eventType')).toBe('BOOKING_REMINDER');expect(r.request.params.get('status')).toBe('RETRY');
    r.flush(empty);expect((await p).content).toEqual([]);
  });
  it('denies all network access without permission',async()=>{
    await expect(firstValueFrom(service.list({page:0}))).rejects.toThrow();
    await expect(firstValueFrom(service.preferences())).rejects.toThrow();
    await expect(firstValueFrom(service.templates('BOOKING_REQUESTED','EMAIL',0))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('queries preferences without outbox permission',async()=>{
    granted=[TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_READ];const p=firstValueFrom(service.preferences());
    const r=http.expectOne(url+'/preferences');expect(r.request.method).toBe('GET');expect(r.request.context.get(AUTHENTICATION_CONTEXT)).toBe('TENANT');r.flush([]);await p;
    await expect(firstValueFrom(service.list({page:0}))).rejects.toThrow();http.expectNone(()=>true);
  });
  it('queries templates with mandatory pair and no tenant param',async()=>{
    granted=[TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_READ];
    const p=firstValueFrom(service.templates('BOOKING_REQUESTED','SMS',0)),r=http.expectOne(x=>x.url===url+'/templates');
    expect(r.request.params.keys().sort()).toEqual(['channel','eventType','page','size']);expect(r.request.params.get('channel')).toBe('SMS');
    r.flush(empty);await p;
  });
  it('queries attempts only for internal id',async()=>{
    granted=[TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ];const p=firstValueFrom(service.attempts(id,0));
    const r=http.expectOne(x=>x.url===url+'/'+id+'/attempts');expect(r.request.method).toBe('GET');r.flush(empty);await p;
    await expect(firstValueFrom(service.attempts('000001',0))).rejects.toThrow();http.expectNone(()=>true);
  });
  it('rejects invalid page before request',async()=>{
    granted=[TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ];await expect(firstValueFrom(service.list({page:-1}))).rejects.toThrow();http.expectNone(()=>true);
  });
  it('rejects response after permission disappears',async()=>{
    granted=[TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ];const p=firstValueFrom(service.list({page:0}));
    const assertion=expect(p).rejects.toThrow();const r=http.expectOne(x=>x.url===url);granted=[];r.flush(empty);await assertion;
  });
  it('rejects management alone for reading preferences and models',async()=>{
    granted=[TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_MANAGE,TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_MANAGE];
    await expect(firstValueFrom(service.preferences())).rejects.toThrow();await expect(firstValueFrom(service.templates('BOOKING_REQUESTED','EMAIL',0))).rejects.toThrow();http.expectNone(()=>true);
  });
  it('rejects mismatched response from detail endpoint',async()=>{
    granted=[TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ];const p=firstValueFrom(service.detail(id));const assertion=expect(p).rejects.toThrow();
    http.expectOne(url+'/'+id).flush({id:'22222222-2222-4222-8222-222222222222'});await assertion;
  });
});
