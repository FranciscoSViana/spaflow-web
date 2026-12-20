import { describe,it,expect } from 'vitest';
import { validateNotification,validateAttempt,validatePreferences,validateTemplate,validateNotificationPage,notificationId } from './notification-response.validator';
const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',at='2026-12-19T13:00:00Z';
const n={id,eventType:'BOOKING_CONFIRMED',channel:'EMAIL',referenceType:'BOOKING',referenceId:other,referenceRevision:1,templateId:other,status:'SENT',attempts:1,maxAttempts:3,scheduledAt:at,nextAttemptAt:at,expiresAt:'2026-12-20T13:00:00Z',sentAt:at,finishedAt:at,lastErrorCode:null,createdAt:at,updatedAt:at,referenceRecordNumber:'16'};
const pref={id,eventType:'BOOKING_REMINDER',channel:'EMAIL',enabled:true,reminderOffsetMinutes:1440,version:0,createdAt:at,updatedAt:at};
const template={id,eventType:'BOOKING_CONFIRMED',channel:'EMAIL',templateVersion:1,subject:'Confirmado',body:'Olá, {{customerName}}!',active:true,createdAt:at,updatedAt:at};
const attempt={id,notificationId:other,attemptNumber:1,outcome:'SENT',errorCode:null,startedAt:at,finishedAt:at};
describe('NotificationResponseValidator',()=>{
  it('preserves only contract fields',()=>{const result=validateNotification({...n,recipient:'private',payload:'secret'});expect(result.referenceRecordNumber).toBe('16');expect('recipient' in result).toBe(false);expect('payload' in result).toBe(false);});
  it('accepts hidden reference',()=>expect(validateNotification({...n,referenceRecordNumber:null}).referenceRecordNumber).toBe(null));
  it.each([
    {id:'16'},{channel:'WHATSAPP'},{status:'DELIVERED'},{referenceType:'PAYMENT'},{referenceRevision:null},
    {templateId:null},{attempts:4},{maxAttempts:0},{lastErrorCode:'<b>bad</b>'},{createdAt:'bad'},
    {referenceRecordNumber:'0'},{referenceRecordNumber:16},{nextAttemptAt:null},{expiresAt:null}
  ])('rejects invalid notification %j',patch=>expect(()=>validateNotification({...n,...patch})).toThrow());
  it('checks requested id',()=>expect(()=>validateNotification(n,other)).toThrow());
  it('checks applied filter',()=>expect(()=>validateNotification(n,undefined,{page:0,status:'FAILED'})).toThrow());
  it('accepts finance reference without revision',()=>expect(validateNotification({...n,eventType:'PAYMENT_RECEIVED',referenceType:'PAYMENT',referenceRevision:null}).referenceType).toBe('PAYMENT'));
  it('rejects a booking revision for finance',()=>expect(()=>validateNotification({...n,eventType:'PAYMENT_REFUNDED',referenceType:'REFUND'})).toThrow());
  it('accepts attempt bound to its parent',()=>expect(validateAttempt(attempt,other).attemptNumber).toBe(1));
  it('rejects mismatched attempt parent',()=>expect(()=>validateAttempt(attempt,id)).toThrow());
  it('rejects invalid outcome',()=>expect(()=>validateAttempt({...attempt,outcome:'UNKNOWN'},other)).toThrow());
  it('rejects reversed attempt dates',()=>expect(()=>validateAttempt({...attempt,finishedAt:'2026-12-18T13:00:00Z'},other)).toThrow());
  it('accepts valid preferences',()=>expect(validatePreferences([pref])[0].reminderOffsetMinutes).toBe(1440));
  it.each([{reminderOffsetMinutes:14},{reminderOffsetMinutes:10081},{enabled:'true'},{version:-1},{eventType:'BOOKING_CONFIRMED'}])('rejects invalid preference %j',patch=>expect(()=>validatePreferences([{...pref,...patch}])).toThrow());
  it('rejects duplicate event/channel',()=>expect(()=>validatePreferences([pref,{...pref,id:other}])).toThrow());
  it('accepts plain text template',()=>expect(validateTemplate(template,'BOOKING_CONFIRMED','EMAIL').body).toBe(template.body));
  it('accepts SMS with null subject',()=>expect(validateTemplate({...template,channel:'SMS',subject:null},'BOOKING_CONFIRMED','SMS').subject).toBe(null));
  it('rejects SMS subject',()=>expect(()=>validateTemplate({...template,channel:'SMS'},'BOOKING_CONFIRMED','SMS')).toThrow());
  it('rejects wrong filter pair',()=>expect(()=>validateTemplate(template,'BOOKING_REMINDER','EMAIL')).toThrow());
  it('rejects invalid version',()=>expect(()=>validateTemplate({...template,templateVersion:0},'BOOKING_CONFIRMED','EMAIL')).toThrow());
  it('accepts empty page',()=>expect(validateNotificationPage({content:[],page:0,size:20,hasNext:false},0,20,x=>validateNotification(x)).content).toEqual([]));
  it.each([{page:1},{size:10},{hasNext:true},{content:null}])('rejects invalid page %j',patch=>expect(()=>validateNotificationPage({content:[],page:0,size:20,hasNext:false,...patch},0,20,x=>validateNotification(x))).toThrow());
  it('rejects duplicate ids',()=>expect(()=>validateNotificationPage({content:[n,n],page:0,size:20,hasNext:false},0,20,x=>validateNotification(x))).toThrow());
  it('rejects business number as internal id',()=>expect(()=>notificationId('000001')).toThrow());
});
