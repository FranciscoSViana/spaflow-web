import { signal } from '@angular/core';
import { ComponentFixture,TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { of,Subject,throwError } from 'rxjs';
import { describe,it,expect,vi,beforeEach } from 'vitest';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS,TenantPermissionCode } from '../../../../../core/auth/constants/tenant-permissions.constants';
import { NotificationReadService } from '../../services/notification-read.service';
import { NotificationMutationService } from '../../services/notification-mutation.service';
import { NotificationMutationCommand } from '../../models/notification-mutation.model';
import { NotificationCenterComponent } from './notification-center.component';
import { NotificationArea,NotificationRecord,NotificationPreferenceRecord,NotificationTemplateRecord,NotificationPage } from '../../models/notification.model';

describe('NotificationCenterComponent',()=>{
  let fixture:ComponentFixture<NotificationCenterComponent>;
  const grants=signal<readonly TenantPermissionCode[]>([]);
  const record:NotificationRecord={id:'11111111-1111-4111-8111-111111111111',eventType:'BOOKING_CONFIRMED',channel:'EMAIL',
    referenceType:'BOOKING',referenceId:'22222222-2222-4222-8222-222222222222',referenceRevision:1,templateId:'33333333-3333-4333-8333-333333333333',
    status:'SENT',attempts:1,maxAttempts:3,scheduledAt:'2026-12-19T13:00:00Z',nextAttemptAt:'2026-12-19T13:00:00Z',expiresAt:'2026-12-20T13:00:00Z',
    sentAt:'2026-12-19T13:00:00Z',finishedAt:'2026-12-19T13:00:00Z',lastErrorCode:null,createdAt:'2026-12-19T13:00:00Z',updatedAt:'2026-12-19T13:00:00Z',referenceRecordNumber:'6'};
  const list=vi.fn(()=>of({content:[record],page:0,size:20,hasNext:false}));
  const attempts=vi.fn(()=>of({content:[],page:0,size:20,hasNext:false}));
  const detail=vi.fn(()=>of(record));
  const at='2026-12-19T13:00:00Z';
  const pref:NotificationPreferenceRecord={id:record.id,eventType:'BOOKING_REMINDER',channel:'EMAIL',enabled:true,reminderOffsetMinutes:1440,version:1,createdAt:at,updatedAt:at};
  const model:NotificationTemplateRecord={id:record.templateId,eventType:'BOOKING_REQUESTED',channel:'EMAIL',subject:'Olá',body:'{{customerName}}',templateVersion:1,active:false,createdAt:at,updatedAt:at};
  const preferences=vi.fn(()=>of<readonly NotificationPreferenceRecord[]>([]));
  const templates=vi.fn(()=>of<NotificationPage<NotificationTemplateRecord>>({content:[],page:0,size:20,hasNext:false}));
  const execute=vi.fn((_command:NotificationMutationCommand)=>of<NotificationPreferenceRecord|NotificationTemplateRecord>(pref));
  beforeEach(()=>{grants.set([]);vi.clearAllMocks();});
  function setup(area:NotificationArea){
    TestBed.configureTestingModule({declarations:[NotificationCenterComponent],imports:[CommonModule,ReactiveFormsModule],
      providers:[{provide:ActivatedRoute,useValue:{snapshot:{data:{notificationArea:area}}}}]});
    TestBed.overrideComponent(NotificationCenterComponent,{set:{providers:[
      {provide:TenantActionAuthorizationService,useValue:{canRead:(p:TenantPermissionCode)=>grants().includes(p)}},
      {provide:NotificationReadService,useValue:{list,attempts,detail,preferences,templates}},
      {provide:NotificationMutationService,useValue:{execute}}
    ]}});
    fixture=TestBed.createComponent(NotificationCenterComponent);fixture.detectChanges();return fixture.componentInstance;
  }
  function pageText():string{return fixture.nativeElement.textContent as string;}
  it('renders outbox and business reference without UUID',()=>{
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ,TENANT_PERMISSIONS.BOOKINGS_READ]);setup('outbox');
    expect(pageText()).toContain('Agendamento 000006');expect(pageText()).not.toContain(record.referenceId);expect(pageText()).not.toContain(record.id);
  });
  it('hides reference without underlying booking permission',()=>{
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ]);setup('outbox');
    expect(pageText()).toContain('Referência restrita ou indisponível');expect(pageText()).not.toContain('000006');
  });
  it('shows detail and scopes attempts to selected notification',()=>{
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ]);const c=setup('outbox');c.open(record);fixture.detectChanges();
    expect(attempts).toHaveBeenCalledWith(record.id,0);expect(pageText()).toContain('Tentativas de envio');
  });
  it('does not query detail for row outside loaded page',()=>{
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ]);const c=setup('outbox');c.open({...record,id:record.referenceId});expect(detail).not.toHaveBeenCalled();
  });
  it('does not request when unauthorized',()=>{setup('outbox');expect(list).not.toHaveBeenCalled();expect(pageText()).toContain('Consulta indisponível');});
  it('clears data after revocation',()=>{
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ]);const c=setup('outbox');grants.set([]);fixture.detectChanges();
    expect(c.rows()).toBe(null);expect(pageText()).not.toContain('Agendamento confirmado');
  });
  it('applies selected filters',()=>{
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ]);const c=setup('outbox');c.event.setValue('BOOKING_REMINDER');c.channel.setValue('SMS');c.status.setValue('RETRY');
    c.applyFilters();expect(list).toHaveBeenLastCalledWith({page:0,eventType:'BOOKING_REMINDER',channel:'SMS',status:'RETRY'});
  });
  it('loads independent preferences',()=>{
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_READ]);setup('preferences');expect(preferences).toHaveBeenCalledTimes(1);expect(list).not.toHaveBeenCalled();expect(pageText()).toContain('Nenhuma preferência cadastrada');
  });
  it('loads template versions with default explicit pair',()=>{
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_READ]);setup('templates');expect(templates).toHaveBeenCalledWith('BOOKING_REQUESTED','EMAIL',0);expect(list).not.toHaveBeenCalled();
  });
  it('renders error, not stale data',()=>{
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ]);list.mockReturnValueOnce(throwError(()=>new Error('test')));
    const c=setup('outbox');expect(c.rows()).toBe(null);expect(pageText()).toContain('Não foi possível consultar');
  });
  it('cancels outdated requests on filter change',()=>{
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ]);const pending=new Subject<{content:NotificationRecord[];page:number;size:number;hasNext:boolean}>();
    list.mockReturnValueOnce(pending);const c=setup('outbox');c.applyFilters();pending.next({content:[],page:0,size:20,hasNext:false});
    expect(c.rows()?.content.length).toBe(1);pending.complete();
  });

  function managePreferences():void {
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_READ,TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_MANAGE]);
  }
  function manageTemplates():void {
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_READ,TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_MANAGE]);
  }
  function loadedTemplate():void {
    templates.mockReturnValueOnce(of({content:[model],page:0,size:20,hasNext:false}));
  }
  it('does not expose preference editor to read-only profile',()=>{
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_READ]);
    const c=setup('preferences');c.beginPreference();fixture.detectChanges();
    expect(c.draft()).toBe(null);expect(pageText()).not.toContain('Nova preferência');expect(execute).not.toHaveBeenCalled();
  });
  it('opens only unregistered preference pairs for creation',()=>{
    managePreferences();preferences.mockReturnValueOnce(of([pref]));
    const c=setup('preferences');c.beginPreference();fixture.detectChanges();
    expect(c.missingPairs()).toHaveLength(13);expect(c.missingPairs().some(x=>x.key==='BOOKING_REMINDER:EMAIL')).toBe(false);
    expect(pageText()).toContain('Configurar preferência');expect(pageText()).not.toContain(pref.id);
  });
  it('requires confirmation and loaded version to edit a preference',()=>{
    managePreferences();preferences.mockReturnValueOnce(of([pref]));
    const c=setup('preferences');c.beginPreference(pref);c.enabled.setValue(false);c.submitMutation();
    expect(execute).not.toHaveBeenCalled();c.confirmed.setValue(true);c.submitMutation();
    expect(execute).toHaveBeenCalledWith({action:'savePreference',eventType:'BOOKING_REMINDER',channel:'EMAIL',enabled:false,reminderOffsetMinutes:1440,current:pref});
    expect(preferences).toHaveBeenCalledTimes(2);
  });
  it('rejects preference with stale or foreign row absent from page',()=>{
    managePreferences();preferences.mockReturnValueOnce(of([pref]));const c=setup('preferences');
    c.beginPreference({...pref,id:record.referenceId});expect(c.draft()).toBe(null);
  });
  it('resets confirmation after modifying a field',()=>{
    managePreferences();const c=setup('preferences');c.beginPreference();c.confirmed.setValue(true);c.enabled.setValue(false);
    expect(c.confirmed.value).toBe(false);c.submitMutation();expect(execute).not.toHaveBeenCalled();
  });
  it('rejects invalid reminder before invoking mutation service',()=>{
    managePreferences();preferences.mockReturnValueOnce(of([pref]));const c=setup('preferences');c.beginPreference(pref);
    c.offset.setValue(14);c.confirmed.setValue(true);c.submitMutation();
    expect(execute).not.toHaveBeenCalled();expect(c.managementError()).toContain('15 a 10080');
  });
  it('creates a template from currently applied pair',()=>{
    manageTemplates();const c=setup('templates');c.beginTemplate();c.subject.setValue('Olá');c.body.setValue('{{customerName}}');
    c.event.setValue('PAYMENT_RECEIVED');c.confirmed.setValue(true);c.submitMutation();
    expect(execute).toHaveBeenCalledWith({action:'createTemplate',eventType:'BOOKING_REQUESTED',channel:'EMAIL',subject:'Olá',body:'{{customerName}}'});
    expect(templates).toHaveBeenLastCalledWith('BOOKING_REQUESTED','EMAIL',0);
  });
  it('copies model data without replacing its version',()=>{
    manageTemplates();loadedTemplate();const c=setup('templates');c.beginTemplate(model);
    expect(c.subject.value).toBe(model.subject);expect(c.body.value).toBe(model.body);expect(c.draft()?.kind).toBe('create');
  });
  it('activates only a loaded model after confirmation',()=>{
    manageTemplates();loadedTemplate();const c=setup('templates');c.beginTemplateStatus({...model,id:record.id});expect(c.draft()).toBe(null);
    c.beginTemplateStatus(model);c.submitMutation();expect(execute).not.toHaveBeenCalled();
    c.confirmed.setValue(true);c.submitMutation();expect(execute).toHaveBeenCalledWith({action:'activateTemplate',template:model});
  });
  it('prevents duplicate mutation while response is pending',()=>{
    manageTemplates();const pending=new Subject<NotificationPreferenceRecord|NotificationTemplateRecord>();
    execute.mockReturnValueOnce(pending);const c=setup('templates');c.beginTemplate();c.subject.setValue('Olá');c.body.setValue('Mensagem');
    c.confirmed.setValue(true);c.submitMutation();c.submitMutation();c.applyFilters();expect(execute).toHaveBeenCalledTimes(1);
    expect(templates).toHaveBeenCalledTimes(1);pending.next(model);pending.complete();expect(templates).toHaveBeenCalledTimes(2);
  });
  it('discards pending response after management permission revoked',()=>{
    manageTemplates();loadedTemplate();const pending=new Subject<NotificationPreferenceRecord|NotificationTemplateRecord>();
    execute.mockReturnValueOnce(pending);const c=setup('templates');c.beginTemplateStatus(model);c.confirmed.setValue(true);c.submitMutation();
    grants.set([TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_READ]);fixture.detectChanges();pending.next(model);pending.complete();
    expect(c.draft()).toBe(null);expect(c.saving()).toBe(false);expect(c.managementNotice()).toBe('');
    expect(templates).toHaveBeenCalledTimes(1);
  });
  it('refreshes after conflict without retry or exposing backend error',()=>{
    managePreferences();preferences.mockReturnValueOnce(of([pref]));
    execute.mockReturnValueOnce(throwError(()=>new HttpErrorResponse({status:409,error:'private detail'})));
    const c=setup('preferences');c.beginPreference(pref);c.confirmed.setValue(true);c.submitMutation();
    expect(execute).toHaveBeenCalledTimes(1);expect(preferences).toHaveBeenCalledTimes(2);
    expect(c.managementNotice()).toContain('outra operação');expect(c.managementNotice()).not.toContain('private detail');
  });
});
