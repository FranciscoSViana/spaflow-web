import { isTenantPermissionUuid } from '../../../../core/auth/validators/tenant-permission-response.validator';
import { isBusinessRecordNumber } from '../../../../shared/utils/business-record-number.util';
import { NOTIFICATION_EVENTS,NOTIFICATION_CHANNELS,NOTIFICATION_STATUSES,NOTIFICATION_REFERENCE_TYPES,NOTIFICATION_OUTCOMES,
  NotificationRecord,NotificationAttemptRecord,NotificationPreferenceRecord,NotificationTemplateRecord,NotificationPage,NotificationQuery } from '../models/notification.model';

type Obj=Record<string,unknown>;
const invalid=():never=>{throw new Error('Resposta de notificações inválida.');};
function obj(v:unknown):Obj {if (!v||typeof v!=='object'||Array.isArray(v))return invalid(); return v as Obj;}
export function notificationId(v:unknown):string {return isTenantPermissionUuid(v)?v:invalid();}
function one<T extends string>(v:unknown,values:readonly T[]):T {if(typeof v!=='string'||!values.includes(v as T))return invalid();return v as T;}
function integer(v:unknown,min=0,max=Number.MAX_SAFE_INTEGER):number {if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)return invalid();return v;}
function bool(v:unknown):boolean {return typeof v==='boolean'?v:invalid();}
function date(v:unknown):string {if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v)||!Number.isFinite(Date.parse(v)))return invalid();return v;}
function optionalDate(v:unknown):string|null{return v===null?null:date(v);}
function code(v:unknown):string|null {if(v===null)return null;if(typeof v!=='string'||!/^[A-Z0-9_]{1,64}$/.test(v))return invalid();return v;}
function text(v:unknown,max:number):string {if(typeof v!=='string'||!v.trim()||v.length>max)return invalid();return v;}
function chronology(a:string,b:string):void{if(Date.parse(b)<Date.parse(a))invalid();}
function recordNumber(v:unknown):string|null {return v===null?null:isBusinessRecordNumber(v)?v:invalid();}
export function validateNotification(v:unknown,expectedId?:string,query?:NotificationQuery):NotificationRecord {
  const o=obj(v),id=notificationId(o['id']),eventType=one(o['eventType'],NOTIFICATION_EVENTS),channel=one(o['channel'],NOTIFICATION_CHANNELS),
    referenceType=one(o['referenceType'],NOTIFICATION_REFERENCE_TYPES),status=one(o['status'],NOTIFICATION_STATUSES);
  if(expectedId&&id.toLowerCase()!==notificationId(expectedId).toLowerCase())invalid();
  if(query&&((query.eventType&&query.eventType!==eventType)||(query.channel&&query.channel!==channel)||(query.status&&query.status!==status)))invalid();
  const expectedType=eventType.startsWith('BOOKING_')?'BOOKING':eventType==='PAYMENT_RECEIVED'?'PAYMENT':'REFUND';
  if(referenceType!==expectedType)invalid();
  const referenceRevision=o['referenceRevision']===null?null:integer(o['referenceRevision'],0);
  if((referenceType==='BOOKING')!==(referenceRevision!==null))invalid();
  const maxAttempts=integer(o['maxAttempts'],1),attempts=integer(o['attempts'],0,maxAttempts);
  const createdAt=date(o['createdAt']),updatedAt=date(o['updatedAt']); chronology(createdAt,updatedAt);
  return Object.freeze({id,eventType,channel,referenceType,referenceId:notificationId(o['referenceId']),referenceRevision,
    templateId:notificationId(o['templateId']),status,attempts,maxAttempts,scheduledAt:date(o['scheduledAt']),
    nextAttemptAt:date(o['nextAttemptAt']),expiresAt:date(o['expiresAt']),sentAt:optionalDate(o['sentAt']),
    finishedAt:optionalDate(o['finishedAt']),lastErrorCode:code(o['lastErrorCode']),createdAt,updatedAt,
    referenceRecordNumber:recordNumber(o['referenceRecordNumber'])});
}
export function validateAttempt(v:unknown,expectedNotification:string):NotificationAttemptRecord {
  const o=obj(v),notificationIdValue=notificationId(o['notificationId']);
  if(notificationIdValue.toLowerCase()!==notificationId(expectedNotification).toLowerCase())invalid();
  const startedAt=date(o['startedAt']),finishedAt=date(o['finishedAt']);chronology(startedAt,finishedAt);
  return Object.freeze({id:notificationId(o['id']),notificationId:notificationIdValue,attemptNumber:integer(o['attemptNumber'],1),
    outcome:one(o['outcome'],NOTIFICATION_OUTCOMES),errorCode:code(o['errorCode']),startedAt,finishedAt});
}
export function validatePreference(v:unknown):NotificationPreferenceRecord {
  const o=obj(v),eventType=one(o['eventType'],NOTIFICATION_EVENTS);
  const reminderOffsetMinutes=o['reminderOffsetMinutes']===null?null:integer(o['reminderOffsetMinutes'],15,10080);
  if((eventType==='BOOKING_REMINDER')!==(reminderOffsetMinutes!==null))invalid();
  const createdAt=date(o['createdAt']),updatedAt=date(o['updatedAt']);chronology(createdAt,updatedAt);
  return Object.freeze({id:notificationId(o['id']),eventType,channel:one(o['channel'],NOTIFICATION_CHANNELS),enabled:bool(o['enabled']),
    reminderOffsetMinutes,version:integer(o['version']),createdAt,updatedAt});
}
export function validatePreferences(v:unknown):readonly NotificationPreferenceRecord[]{
  if(!Array.isArray(v)||v.length>14)return invalid();
  const rows=v.map(validatePreference);
  if(new Set(rows.map(r=>r.id.toLowerCase())).size!==rows.length||new Set(rows.map(r=>r.eventType+':'+r.channel)).size!==rows.length)invalid();
  return Object.freeze(rows);
}
export function validateTemplate(v:unknown,eventTypeExpected:unknown,channelExpected:unknown):NotificationTemplateRecord {
  const o=obj(v),eventType=one(o['eventType'],NOTIFICATION_EVENTS),channel=one(o['channel'],NOTIFICATION_CHANNELS);
  if(eventType!==eventTypeExpected||channel!==channelExpected)invalid();
  const subject=o['subject']===null?null:text(o['subject'],200);
  if((channel==='EMAIL')!==(subject!==null))invalid();
  const createdAt=date(o['createdAt']),updatedAt=date(o['updatedAt']);chronology(createdAt,updatedAt);
  return Object.freeze({id:notificationId(o['id']),eventType,channel,templateVersion:integer(o['templateVersion'],1),
    subject,body:text(o['body'],10000),active:bool(o['active']),createdAt,updatedAt});
}
export function validateNotificationPage<T extends {readonly id:string}>(v:unknown,page:number,size:number,normalize:(value:unknown)=>T):NotificationPage<T>{
  const o=obj(v),c=o['content'];
  if(o['page']!==page||o['size']!==size||!Array.isArray(c)||c.length>size||typeof o['hasNext']!=='boolean'||(o['hasNext']&&c.length===0))return invalid();
  const rows=c.map(normalize);
  if(new Set(rows.map(r=>r.id.toLowerCase())).size!==rows.length)invalid();
  return Object.freeze({content:Object.freeze(rows),page,size,hasNext:o['hasNext']});
}
