import { NotificationMutationCommand,NotificationMutationRequest } from '../models/notification-mutation.model';
import { NotificationChannel,NotificationEvent,NotificationPreferenceRecord,NotificationTemplateRecord,NOTIFICATION_CHANNELS,NOTIFICATION_EVENTS } from '../models/notification.model';
import { notificationId,validatePreference,validateTemplate } from './notification-response.validator';

const BOOKING_VARIABLES=['tenantName','customerName','serviceName','professionalName','bookingDate','bookingTime','bookingEndTime','bookingReference'] as const;
const PAYMENT_VARIABLES=['tenantName','customerName','serviceName','paymentAmount','paymentMethod','paymentDate','paymentReference'] as const;
const REFUND_VARIABLES=['tenantName','customerName','serviceName','refundAmount','refundDate','refundReference'] as const;

export function templateVariables(event:NotificationEvent):readonly string[]{
  if(!NOTIFICATION_EVENTS.includes(event))throw new Error('Evento inválido.');
  return event==='PAYMENT_RECEIVED'?PAYMENT_VARIABLES:event==='PAYMENT_REFUNDED'?REFUND_VARIABLES:BOOKING_VARIABLES;
}
function requirePair(event:NotificationEvent,channel:NotificationChannel):void{
  if(!NOTIFICATION_EVENTS.includes(event)||!NOTIFICATION_CHANNELS.includes(channel))throw new Error('Selecione um evento e canal válidos.');
}
function checkPlaceholder(event:NotificationEvent,text:string):void{
  const allowed=templateVariables(event);
  const remainder=text.replace(/\{\{([a-zA-Z][a-zA-Z0-9]{0,63})\}\}/g,(_match:string,key:string)=>{
    if(!allowed.includes(key))throw new Error('O modelo contém uma variável não permitida para o evento.');
    return '';
  });
  if(remainder.includes('{{')||remainder.includes('}}'))throw new Error('Há uma variável com formato inválido no modelo.');
}
function requireText(value:unknown,max:number,label:string):asserts value is string {
  if(typeof value!=='string'||!value.trim()||value.length>max)throw new Error(label);
}

export function prepareNotificationMutation(command:NotificationMutationCommand):NotificationMutationRequest{
  if(command.action==='savePreference'){
    requirePair(command.eventType,command.channel);
    if(typeof command.enabled!=='boolean')throw new Error('Situação da preferência inválida.');
    const offset=command.reminderOffsetMinutes;
    if(command.eventType==='BOOKING_REMINDER'){
      if(typeof offset!=='number'||!Number.isSafeInteger(offset)||offset<15||offset>10080)throw new Error('Informe uma antecedência inteira de 15 a 10080 minutos.');
    }else if(offset!==null)throw new Error('Antecedência disponível somente para lembretes.');
    const current=command.current===null?null:validatePreference(command.current);
    if(current&&(current.eventType!==command.eventType||current.channel!==command.channel))throw new Error('Preferência incompatível com o evento e canal.');
    if(current&&current.version===Number.MAX_SAFE_INTEGER&&(current.enabled!==command.enabled||current.reminderOffsetMinutes!==offset))throw new Error('Versão da preferência fora do limite.');
    return {method:'PUT',path:'/preferences',expectedStatus:200,body:Object.freeze({
      eventType:command.eventType,channel:command.channel,enabled:command.enabled,reminderOffsetMinutes:offset,expectedVersion:current?.version??null
    })};
  }
  if(command.action==='createTemplate'){
    requirePair(command.eventType,command.channel);
    const {subject,body}=command;
    if(command.channel==='EMAIL'){
      requireText(subject,200,'Informe um assunto com até 200 caracteres.');
      if(/[\r\n]/.test(subject))throw new Error('O assunto não pode conter quebras de linha.');
      checkPlaceholder(command.eventType,subject);
    }else if(subject!==null)throw new Error('SMS não permite assunto.');
    requireText(body,10000,'Informe uma mensagem com até 10000 caracteres.');
    checkPlaceholder(command.eventType,body);
    return {method:'POST',path:'/templates',expectedStatus:201,body:Object.freeze({
      eventType:command.eventType,channel:command.channel,subject,body
    })};
  }
  if(command.action==='activateTemplate'||command.action==='deactivateTemplate'){
    const row=validateTemplate(command.template,command.template.eventType,command.template.channel);
    const active=command.action==='activateTemplate';
    if(row.active===active)throw new Error('O modelo já está na situação solicitada.');
    return {method:'PATCH',path:'/templates/'+notificationId(row.id)+(active?'/activate':'/deactivate'),body:null,expectedStatus:200};
  }
  throw new Error('Operação de notificação inválida.');
}

export function validateNotificationMutationResponse(value:unknown,command:NotificationMutationCommand):NotificationPreferenceRecord|NotificationTemplateRecord{
  const invalid=():never=>{throw new Error('Resposta da alteração de notificação inconclusiva.');};
  if(command.action==='savePreference'){
    const row=validatePreference(value),current=command.current;
    const changed=!!current&&(current.enabled!==command.enabled||current.reminderOffsetMinutes!==command.reminderOffsetMinutes);
    const version=current?current.version+(changed?1:0):0;
    if(row.eventType!==command.eventType||row.channel!==command.channel||row.enabled!==command.enabled||
      row.reminderOffsetMinutes!==command.reminderOffsetMinutes||row.version!==version||
      (current&&row.id.toLowerCase()!==current.id.toLowerCase()))return invalid();
    return row;
  }
  if(command.action==='createTemplate'){
    const row=validateTemplate(value,command.eventType,command.channel);
    if(row.active||row.subject!==command.subject||row.body!==command.body)return invalid();
    return row;
  }
  const current=command.template;
  const row=validateTemplate(value,current.eventType,current.channel);
  if(row.id.toLowerCase()!==current.id.toLowerCase()||row.templateVersion!==current.templateVersion||
    row.body!==current.body||row.subject!==current.subject||row.active!==(command.action==='activateTemplate'))return invalid();
  return row;
}
