import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController,provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach,afterEach,describe,it,expect } from 'vitest';
import { environment } from '../../../../../environments/environment';
import { AUTHENTICATION_CONTEXT } from '../../../../core/auth/context/authentication-context';
import { TENANT_PERMISSIONS as P,TenantPermissionCode } from '../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { NotificationMutationService } from './notification-mutation.service';
import { NotificationPreferenceRecord,NotificationTemplateRecord } from '../models/notification.model';
describe('NotificationMutationService',()=>{
  const base=environment.apiUrl+'/notifications',at='2026-12-19T13:00:00Z',id='11111111-1111-4111-8111-111111111111';
  const pref:NotificationPreferenceRecord={id,eventType:'BOOKING_REMINDER',channel:'SMS',enabled:true,reminderOffsetMinutes:60,version:0,createdAt:at,updatedAt:at};
  const model:NotificationTemplateRecord={id,eventType:'BOOKING_REQUESTED',channel:'EMAIL',subject:'Olá',body:'{{customerName}}',templateVersion:1,active:false,createdAt:at,updatedAt:at};
  const save={action:'savePreference',eventType:pref.eventType,channel:pref.channel,enabled:true,reminderOffsetMinutes:60,current:null} as const;
  const create={action:'createTemplate',eventType:model.eventType,channel:model.channel,subject:model.subject,body:model.body} as const;
  let service:NotificationMutationService,http:HttpTestingController,grants:readonly TenantPermissionCode[];
  beforeEach(()=>{
    grants=[];
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),NotificationMutationService,
      {provide:TenantActionAuthorizationService,useValue:{canRead:(p:TenantPermissionCode)=>grants.includes(p)}}]});
    service=TestBed.inject(NotificationMutationService);http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  it('creates preference with authenticated tenant context and no tenant identifier',async()=>{
    grants=[P.NOTIFICATION_PREFERENCES_READ,P.NOTIFICATION_PREFERENCES_MANAGE];
    const p=firstValueFrom(service.execute(save));const r=http.expectOne(base+'/preferences');
    expect(r.request.method).toBe('PUT');expect(r.request.context.get(AUTHENTICATION_CONTEXT)).toBe('TENANT');
    expect(r.request.body).toEqual({eventType:'BOOKING_REMINDER',channel:'SMS',enabled:true,reminderOffsetMinutes:60,expectedVersion:null});
    r.flush(pref);expect(await p).toEqual(pref);
  });
  it('updates using loaded optimistic version',async()=>{
    grants=[P.NOTIFICATION_PREFERENCES_READ,P.NOTIFICATION_PREFERENCES_MANAGE];
    const p=firstValueFrom(service.execute({...save,current:pref,enabled:false}));const r=http.expectOne(base+'/preferences');
    expect(r.request.body.expectedVersion).toBe(0);r.flush({...pref,enabled:false,version:1});await p;
  });
  it.each([{permissions:[P.NOTIFICATION_PREFERENCES_READ]},{permissions:[P.NOTIFICATION_PREFERENCES_MANAGE]},{permissions:[P.NOTIFICATION_TEMPLATES_READ,P.NOTIFICATION_TEMPLATES_MANAGE]}])('blocks preference without both specific permissions',async({permissions})=>{
    grants=permissions;await expect(firstValueFrom(service.execute(save))).rejects.toThrow();http.expectNone(()=>true);
  });
  it('blocks template without manage',async()=>{
    grants=[P.NOTIFICATION_TEMPLATES_READ];await expect(firstValueFrom(service.execute(create))).rejects.toThrow();http.expectNone(()=>true);
  });
  it('creates version with 201 and exact content',async()=>{
    grants=[P.NOTIFICATION_TEMPLATES_READ,P.NOTIFICATION_TEMPLATES_MANAGE];
    const p=firstValueFrom(service.execute(create));const r=http.expectOne(base+'/templates');
    expect(r.request.method).toBe('POST');expect(r.request.context.get(AUTHENTICATION_CONTEXT)).toBe('TENANT');
    expect(r.request.body).toEqual({eventType:model.eventType,channel:model.channel,subject:model.subject,body:model.body});
    r.flush(model,{status:201,statusText:'Created'});expect(await p).toEqual(model);
  });
  it('rejects unexpected create status and does not retry',async()=>{
    grants=[P.NOTIFICATION_TEMPLATES_READ,P.NOTIFICATION_TEMPLATES_MANAGE];
    const p=firstValueFrom(service.execute(create));const rejected=expect(p).rejects.toThrow();http.expectOne(base+'/templates').flush(model);await rejected;http.expectNone(()=>true);
  });
  it('activates only the specified template',async()=>{
    grants=[P.NOTIFICATION_TEMPLATES_READ,P.NOTIFICATION_TEMPLATES_MANAGE];
    const p=firstValueFrom(service.execute({action:'activateTemplate',template:model}));const r=http.expectOne(base+'/templates/'+id+'/activate');
    expect(r.request.method).toBe('PATCH');expect(r.request.body).toBe(null);r.flush({...model,active:true});await p;
  });
  it('deactivates only the specified template',async()=>{
    grants=[P.NOTIFICATION_TEMPLATES_READ,P.NOTIFICATION_TEMPLATES_MANAGE];
    const p=firstValueFrom(service.execute({action:'deactivateTemplate',template:{...model,active:true}}));const r=http.expectOne(base+'/templates/'+id+'/deactivate');
    expect(r.request.method).toBe('PATCH');r.flush(model);await p;
  });
  it('rejects revocation during operation',async()=>{
    grants=[P.NOTIFICATION_PREFERENCES_READ,P.NOTIFICATION_PREFERENCES_MANAGE];
    const p=firstValueFrom(service.execute(save)),rejected=expect(p).rejects.toThrow();const r=http.expectOne(base+'/preferences');grants=[];r.flush(pref);await rejected;
  });
  it('does not retry conflict',async()=>{
    grants=[P.NOTIFICATION_PREFERENCES_READ,P.NOTIFICATION_PREFERENCES_MANAGE];
    const p=firstValueFrom(service.execute(save)),rejected=expect(p).rejects.toThrow();http.expectOne(base+'/preferences').flush({}, {status:409,statusText:'Conflict'});await rejected;http.expectNone(()=>true);
  });
  it('blocks invalid template variables before HTTP',async()=>{
    grants=[P.NOTIFICATION_TEMPLATES_READ,P.NOTIFICATION_TEMPLATES_MANAGE];
    await expect(firstValueFrom(service.execute({...create,body:'{{unknown}}'}))).rejects.toThrow();http.expectNone(()=>true);
  });
});
