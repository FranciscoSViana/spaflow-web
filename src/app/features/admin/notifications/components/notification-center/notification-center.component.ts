import { Component,OnInit,DestroyRef,inject,signal,effect } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl } from '@angular/forms';
import { Subscription,Observable,forkJoin,merge } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TENANT_PERMISSIONS,TenantPermissionCode } from '../../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { formatBusinessRecordNumber } from '../../../../../shared/utils/business-record-number.util';
import { NotificationReadService } from '../../services/notification-read.service';
import { NotificationMutationService } from '../../services/notification-mutation.service';
import { NotificationMutationCommand,NotificationMutationDraft } from '../../models/notification-mutation.model';
import { prepareNotificationMutation,templateVariables } from '../../validators/notification-mutation.validator';
import { NotificationArea,NotificationEvent,NotificationChannel,NotificationStatus,NotificationRecord,NotificationAttemptRecord,NotificationPreferenceRecord,
  NotificationTemplateRecord,NotificationPage,NOTIFICATION_EVENTS,NOTIFICATION_CHANNELS,NOTIFICATION_STATUSES,EVENT_LABELS,CHANNEL_LABELS,STATUS_LABELS,
  REFERENCE_LABELS,OUTCOME_LABELS } from '../../models/notification.model';

const AREA_PERMISSIONS:Readonly<Record<NotificationArea,TenantPermissionCode>>={
  outbox:TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ,preferences:TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_READ,templates:TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_READ
};

@Component({
  selector:'app-notification-center',standalone:false,
  templateUrl:'./notification-center.component.html',styleUrl:'./notification-center.component.scss',
  providers:[TenantActionAuthorizationService,NotificationReadService,NotificationMutationService]
})
export class NotificationCenterComponent implements OnInit {
  private readonly route=inject(ActivatedRoute);
  private readonly authorization=inject(TenantActionAuthorizationService);
  private readonly service=inject(NotificationReadService);
  private readonly mutations=inject(NotificationMutationService);
  private readonly destroyRef=inject(DestroyRef);
  private subscription?:Subscription;
  private mutationSubscription?:Subscription;
  readonly area:NotificationArea=this.route.snapshot.data['notificationArea'] as NotificationArea;
  readonly title=this.area==='outbox'?'Central de notificações':this.area==='preferences'?'Preferências de notificações':'Modelos de mensagem';
  readonly events=NOTIFICATION_EVENTS; readonly channels=NOTIFICATION_CHANNELS; readonly statuses=NOTIFICATION_STATUSES;
  readonly eventLabels=EVENT_LABELS; readonly channelLabels=CHANNEL_LABELS; readonly statusLabels=STATUS_LABELS;
  readonly referenceLabels=REFERENCE_LABELS; readonly outcomeLabels=OUTCOME_LABELS;
  readonly event=new FormControl<NotificationEvent|''>(this.area==='templates'?'BOOKING_REQUESTED':'',{nonNullable:true});
  readonly channel=new FormControl<NotificationChannel|''>(this.area==='templates'?'EMAIL':'',{nonNullable:true});
  readonly status=new FormControl<NotificationStatus|''>('',{nonNullable:true});
  private appliedEvent:NotificationEvent|undefined;
  private appliedChannel:NotificationChannel|undefined;
  private appliedStatus:NotificationStatus|undefined;
  readonly loading=signal(false); readonly error=signal('');
  readonly rows=signal<NotificationPage<NotificationRecord>|null>(null);
  readonly preferenceRows=signal<readonly NotificationPreferenceRecord[]|null>(null);
  readonly templateRows=signal<NotificationPage<NotificationTemplateRecord>|null>(null);
  readonly detail=signal<NotificationRecord|null>(null);
  readonly attemptRows=signal<NotificationPage<NotificationAttemptRecord>|null>(null);
  readonly expandedTemplate=signal<NotificationTemplateRecord|null>(null);
  readonly draft=signal<NotificationMutationDraft|null>(null);
  readonly saving=signal(false);
  readonly managementError=signal('');
  readonly managementNotice=signal('');
  readonly pair=new FormControl('',{nonNullable:true});
  readonly enabled=new FormControl(true,{nonNullable:true});
  readonly offset=new FormControl<number|null>(1440);
  readonly subject=new FormControl('',{nonNullable:true});
  readonly body=new FormControl('',{nonNullable:true});
  readonly confirmed=new FormControl(false,{nonNullable:true});
  constructor(){
    effect(()=>{if(!this.canRead()){this.subscription?.unsubscribe();this.clear();this.loading.set(false);this.error.set('');}});
    effect(()=>{
      if(!this.canManage()){
        const pending=this.saving();
        this.mutationSubscription?.unsubscribe();
        this.saving.set(false);this.resetDraft();this.managementNotice.set('');
        if(pending){this.clear();}
      }
    });
    merge(this.pair.valueChanges,this.enabled.valueChanges,this.offset.valueChanges,this.subject.valueChanges,this.body.valueChanges)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(()=>this.confirmed.setValue(false,{emitEvent:false}));
  }
  ngOnInit():void{this.applyFilters();}
  canRead():boolean {const p=AREA_PERMISSIONS[this.area];return !!p&&this.authorization.canRead(p);}
  private clear():void {this.resetDraft();this.rows.set(null);this.preferenceRows.set(null);this.templateRows.set(null);this.detail.set(null);this.attemptRows.set(null);this.expandedTemplate.set(null);}
  private run<T>(request:Observable<T>,accept:(value:T)=>void):void {
    if(!this.canRead())return;
    this.subscription?.unsubscribe();this.loading.set(true);this.error.set('');
    this.subscription=request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:value=>{if(!this.canRead()){this.clear();this.loading.set(false);return;}accept(value);this.loading.set(false);},
      error:()=>{this.loading.set(false);if(this.canRead())this.error.set('Não foi possível consultar as notificações. Tente novamente.');else this.clear();}
    });
  }
  applyFilters():void{
    if(!this.canRead()||this.saving())return;
    this.managementNotice.set('');
    this.appliedEvent=this.event.value||undefined;this.appliedChannel=this.channel.value||undefined;this.appliedStatus=this.status.value||undefined;
    this.load(0);
  }
  load(page:number):void {
    if(!this.canRead()||this.saving()||!Number.isSafeInteger(page)||page<0||page>5000)return;
    this.clear();
    if(this.area==='outbox')this.run(this.service.list({page,eventType:this.appliedEvent,channel:this.appliedChannel,status:this.appliedStatus}),v=>this.rows.set(v));
    else if(this.area==='preferences')this.run(this.service.preferences(),v=>this.preferenceRows.set(v));
    else if(this.area==='templates'&&this.appliedEvent&&this.appliedChannel)this.run(this.service.templates(this.appliedEvent,this.appliedChannel,page),v=>this.templateRows.set(v));
    else {this.subscription?.unsubscribe();this.loading.set(false);this.error.set('Selecione o evento e o canal.');}
  }
  open(row:NotificationRecord):void{
    if(!this.canRead()||this.area!=='outbox'||!this.rows()?.content.some(x=>x.id===row.id))return;
    this.detail.set(null);this.attemptRows.set(null);
    this.run(forkJoin({record:this.service.detail(row.id),attempts:this.service.attempts(row.id,0)}),v=>{this.detail.set(v.record);this.attemptRows.set(v.attempts);});
  }
  attemptsPage(page:number):void{
    const detail=this.detail();
    if(!detail||!this.canRead()||this.area!=='outbox'||!Number.isSafeInteger(page)||page<0||page>5000)return;
    this.attemptRows.set(null);this.run(this.service.attempts(detail.id,page),v=>this.attemptRows.set(v));
  }
  closeDetail():void{this.subscription?.unsubscribe();this.detail.set(null);this.attemptRows.set(null);this.error.set('');this.loading.set(false);}
  reference(row:NotificationRecord):string {
    const permission=row.referenceType==='BOOKING'?TENANT_PERMISSIONS.BOOKINGS_READ:TENANT_PERMISSIONS.FINANCE_READ;
    return row.referenceRecordNumber===null||!this.authorization.canRead(permission)?'Referência restrita ou indisponível':this.referenceLabels[row.referenceType]+' '+formatBusinessRecordNumber(row.referenceRecordNumber);
  }
  toggleTemplate(row:NotificationTemplateRecord):void{
    if(!this.canRead()||this.saving()||this.area!=='templates'||!this.templateRows()?.content.some(x=>x.id===row.id))return;
    this.expandedTemplate.set(this.expandedTemplate()?.id===row.id?null:row);
  }

  canManage():boolean {
    if(!this.canRead())return false;
    return this.area==='preferences'?this.authorization.canRead(TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_MANAGE):
      this.area==='templates'&&this.authorization.canRead(TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_MANAGE);
  }

  missingPairs():readonly {eventType:NotificationEvent;channel:NotificationChannel;key:string}[]{
    const rows=this.preferenceRows();
    if(rows===null)return [];
    return this.events.flatMap(eventType=>this.channels.filter(channel=>!rows.some(row=>row.eventType===eventType&&row.channel===channel))
      .map(channel=>({eventType,channel,key:eventType+':'+channel})));
  }
  preferenceEvent():NotificationEvent|undefined {
    const draft=this.draft();
    if(draft?.kind!=='preference')return undefined;
    return draft.current?.eventType??this.missingPairs().find(row=>row.key===this.pair.value)?.eventType;
  }
  preferenceChannel():NotificationChannel|undefined {
    const draft=this.draft();
    if(draft?.kind!=='preference')return undefined;
    return draft.current?.channel??this.missingPairs().find(row=>row.key===this.pair.value)?.channel;
  }
  private resetDraft():void {
    this.draft.set(null);this.pair.setValue('',{emitEvent:false});this.enabled.setValue(true,{emitEvent:false});
    this.offset.setValue(1440,{emitEvent:false});this.subject.setValue('',{emitEvent:false});this.body.setValue('',{emitEvent:false});
    this.confirmed.setValue(false,{emitEvent:false});this.managementError.set('');
  }
  cancelMutation():void {if(!this.saving())this.resetDraft();}
  beginPreference(row?:NotificationPreferenceRecord):void {
    if(!this.canManage()||this.area!=='preferences'||this.loading()||this.saving()||!this.preferenceRows())return;
    const current=row?this.preferenceRows()?.find(item=>item.id===row.id):null;
    if(row&&!current)return;
    const available=this.missingPairs();
    if(!current&&!available.length)return;
    this.resetDraft();this.managementNotice.set('');
    if(current){
      this.pair.setValue(current.eventType+':'+current.channel);this.enabled.setValue(current.enabled);
      this.offset.setValue(current.reminderOffsetMinutes??1440);
    }else this.pair.setValue(available[0].key);
    this.draft.set({kind:'preference',current:current??null});
  }
  beginTemplate(row?:NotificationTemplateRecord):void {
    if(!this.canManage()||this.area!=='templates'||this.loading()||this.saving()||!this.templateRows()||
      !this.appliedEvent||!this.appliedChannel)return;
    const current=row?this.templateRows()?.content.find(item=>item.id===row.id):null;
    if(row&&!current)return;
    this.resetDraft();this.managementNotice.set('');
    if(current){this.subject.setValue(current.subject??'');this.body.setValue(current.body);}
    this.draft.set({kind:'create',eventType:this.appliedEvent,channel:this.appliedChannel});
  }
  beginTemplateStatus(row:NotificationTemplateRecord):void {
    if(!this.canManage()||this.area!=='templates'||this.loading()||this.saving())return;
    const current=this.templateRows()?.content.find(item=>item.id===row.id);
    if(!current)return;
    this.resetDraft();this.managementNotice.set('');
    this.draft.set({kind:current.active?'deactivate':'activate',template:current});
  }
  variables(event:NotificationEvent):readonly string[]{return templateVariables(event);}
  private mutationCommand():NotificationMutationCommand {
    const draft=this.draft();
    if(!draft)throw new Error('Selecione uma operação.');
    if(draft.kind==='preference'){
      const eventType=this.preferenceEvent(),channel=this.preferenceChannel();
      if(!eventType||!channel)throw new Error('Selecione uma preferência disponível.');
      return {action:'savePreference',eventType,channel,enabled:this.enabled.value,
        reminderOffsetMinutes:eventType==='BOOKING_REMINDER'?this.offset.value:null,current:draft.current};
    }
    if(draft.kind==='create')return {action:'createTemplate',eventType:draft.eventType,channel:draft.channel,
      subject:draft.channel==='EMAIL'?this.subject.value:null,body:this.body.value};
    return {action:draft.kind==='activate'?'activateTemplate':'deactivateTemplate',template:draft.template};
  }
  submitMutation():void {
    if(!this.canManage()||this.saving()||this.loading()||!this.draft()||!this.confirmed.value)return;
    let command:NotificationMutationCommand;
    this.managementError.set('');this.managementNotice.set('');
    try{command=this.mutationCommand();prepareNotificationMutation(command);}
    catch(error){this.managementError.set(error instanceof Error?error.message:'Revise os dados informados.');return;}
    this.saving.set(true);
    this.mutationSubscription=this.mutations.execute(command).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:()=>{
        this.saving.set(false);
        if(!this.canManage()){this.clear();return;}
        this.managementNotice.set('Alteração registrada. Consulte os dados atualizados.');
        this.load(0);
      },
      error:(error:unknown)=>{
        this.saving.set(false);
        if(!this.canManage()){this.clear();return;}
        this.managementNotice.set(error instanceof HttpErrorResponse&&error.status===409?
          'O registro foi alterado por outra operação. Confira a versão atual antes de salvar novamente.':
          'Não foi possível confirmar a alteração. Confira os dados atualizados antes de tentar novamente.');
        // A resposta pode ter sido perdida depois de uma gravação. Não repetir a operação.
        this.load(0);
      }
    });
  }
}
