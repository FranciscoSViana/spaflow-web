import {
  DashboardReportCell, DashboardReportMetric, DashboardReportKind, DashboardReportQuery,
  DashboardReportView, DashboardValueFormat, dashboardReportDefinition
} from '../models/dashboard-report.model';

type JsonObject = Record<string, unknown>;
type Field = readonly [key: string, label: string, format: DashboardValueFormat, nullable?: boolean, signed?: boolean];
function invalid(): never { throw new Error('Contrato de relatório inválido.'); }
function obj(value: unknown): JsonObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  return value as JsonObject;
}
function array(value: unknown): readonly unknown[] {
  if (!Array.isArray(value)) return invalid();
  return value;
}
function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return invalid();
  return value;
}
function number(value: unknown, format: DashboardValueFormat, nullable=false, signed=false): number | null {
  if (nullable && (value === null || value === undefined)) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || (!signed && value < 0) ||
    (format === 'count' && !Number.isSafeInteger(value)) || (format === 'percent' && value > 100)) return invalid();
  return value;
}
function uuid(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return invalid();
  return value;
}
function humanName(value: unknown): string {
  const name=text(value);
  // Nunca transforme uma referência técnica em identificação visível.
  return /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(name) ? 'Nome indisponível' : name;
}
function day(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01' || value > '9999-12-30') return invalid();
  const ms = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== value) return invalid();
  return value;
}
function instant(value: unknown): string {
  const result=text(value);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(result) || !Number.isFinite(Date.parse(result))) return invalid();
  return result;
}
function timezone(value: unknown): string {
  const result=text(value);
  try { new Intl.DateTimeFormat('pt-BR',{timeZone:result}).format(0); } catch { return invalid(); }
  return result;
}
function nextDay(date: string): string { return new Date(Date.parse(date + 'T00:00:00Z')+86400000).toISOString().slice(0,10); }
function displayDate(date: string): string { return date.split('-').reverse().join('/'); }
function rangeLabel(from: string, to: string): string { return from === to ? displayDate(from) : displayDate(from)+' a '+displayDate(to); }
function count(value: unknown): number { return number(value,'count') as number; }
function equal(value: unknown, expected: unknown): void { if (value !== expected) invalid(); }
export function validateDashboardReportQuery(kind: DashboardReportKind, query: DashboardReportQuery): void {
  const definition=dashboardReportDefinition(kind);
  if (!definition.dated) return;
  const from=day(query.from),to=day(query.to);
  if (to<from || (Date.parse(to)-Date.parse(from))/86400000+1>366) throw new Error('Informe um período válido de até 366 dias.');
  if (definition.trend && !['DAY','WEEK','MONTH'].includes(query.granularity)) throw new Error('Agrupamento inválido.');
}
export interface OccupancyReportWindow {
  readonly min: string;
  readonly max: string;
  readonly defaultTo: string;
}
// Use a data de negócio do TENANT, não a data escolhida para o histórico ou o relógio do navegador.
export function occupancyReportWindow(generatedAt: string, zone: string): OccupancyReportWindow {
  const reference=instant(generatedAt);
  const parts=new Intl.DateTimeFormat('en-CA',{
    timeZone:timezone(zone),year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(new Date(reference));
  const part=(type: Intl.DateTimeFormatPartTypes):string=>parts.find(value=>value.type===type)?.value??'';
  const min=day(part('year').padStart(4,'0')+'-'+part('month')+'-'+part('day'));
  const addDays=(days:number):string=>day(new Date(Date.parse(min+'T00:00:00Z')+days*86400000).toISOString().slice(0,10));
  return {min,max:addDays(90),defaultTo:addDays(6)};
}
export function validateOccupancyReportPeriod(query:DashboardReportQuery,window:OccupancyReportWindow):void {
  validateDashboardReportQuery('occupancy',query);
  if(query.from<window.min||query.to>window.max) throw new Error('Período de projeção inválido.');
}
const BOOKING_FIELDS: readonly Field[] = [
  ['total','Total','count'],['pendingConfirmation','Pendentes','count'],['confirmed','Confirmados','count'],
  ['completed','Concluídos','count'],['cancelled','Cancelados','count'],['noShow','Não compareceram','count'],['expired','Expirados','count']
];
const RATE_FIELDS: readonly Field[] = [['completionRate','Taxa de conclusão','percent'],['cancellationRate','Taxa de cancelamento','percent'],['noShowRate','Taxa de ausência','percent']];
const OCCUPANCY_FIELDS: readonly Field[] = [
  ['grossCapacityMinutes','Capacidade bruta (min)','decimal'],['blockedMinutes','Bloqueios (min)','decimal'],['netCapacityMinutes','Capacidade líquida (min)','decimal'],
  ['reservedMinutes','Reservados (min)','decimal'],['completedMinutes','Concluídos (min)','decimal'],['occupiedMinutes','Ocupados (min)','decimal'],
  ['freeMinutes','Livres (min)','decimal'],['occupancyRate','Taxa de ocupação','percent',true]
];
const CASH_FIELDS: readonly Field[] = [
  ['grossReceipts','Recebimentos brutos','money'],['customerRefunds','Estornos de clientes','money'],['netReceipts','Recebimentos líquidos','money',false,true],
  ['paidExpenses','Despesas pagas','money'],['expenseReversals','Reversões de despesas','money'],['netExpenses','Despesas líquidas','money',false,true],
  ['totalInflows','Entradas','money'],['totalOutflows','Saídas','money'],['netCashFlow','Saldo de caixa no período','money',false,true]
];
const RECEIVABLE_FIELDS: readonly Field[] = [
  ['totalCount','Recebíveis registrados','count'],['openCount','Em aberto','count'],['partiallyPaidCount','Parcialmente pagos','count'],['paidCount','Pagos','count'],
  ['cancelledCount','Cancelados','count'],['outstandingCount','Com saldo a receber','count'],['originalAmount','Valor original','money'],
  ['discountAmount','Descontos','money'],['netContractedAmount','Contratado líquido','money'],['grossPaidAmount','Pagamentos brutos','money'],
  ['refundedAmount','Estornos','money'],['netPaidAmount','Valor recebido líquido','money',false,true],['outstandingAmount','Saldo a receber','money']
];
const PAYMENT_FIELDS: readonly Field[] = [
  ['paymentCount','Pagamentos','count'],['refundCount','Estornos (quantidade)','count'],['grossReceipts','Recebimentos brutos','money'],
  ['refunds','Estornos','money'],['netReceipts','Recebimentos líquidos','money',false,true],['averagePaymentAmount','Pagamento médio','money',true],
  ['grossReceiptShare','Participação nos recebimentos','percent']
];
const PAYMENT_TOTALS: readonly Field[] = PAYMENT_FIELDS.slice(2,5);
const REVENUE_FIELDS: readonly Field[] = [
  ['grossReceipts','Recebimentos brutos','money'],['refunds','Estornos','money'],['netReceipts','Recebimentos líquidos','money',false,true],
  ['paymentCount','Pagamentos','count'],['refundCount','Estornos (quantidade)','count'],['paidAppointments','Agendamentos pagos','count'],
  ['averageReceivedTicket','Ticket médio recebido','money',true]
];
const CUSTOMER_FIELDS: readonly Field[] = [
  ['registeredCustomers','Clientes cadastrados','count'],['bookedCustomers','Clientes com agendamento','count'],['attendedCustomers','Clientes atendidos','count'],
  ['newCustomers','Novos clientes','count'],['returningCustomers','Clientes recorrentes','count'],['completedAppointments','Atendimentos concluídos','count'],
  ['returningCustomerRate','Taxa de recorrência','percent'],['averageCompletedAppointments','Média de atendimentos','decimal']
];
const METHODS: Readonly<Record<string,string>>={PIX:'Pix',CASH:'Dinheiro',CREDIT_CARD:'Cartão de crédito',DEBIT_CARD:'Cartão de débito',BANK_TRANSFER:'Transferência bancária',OTHER:'Outros'};
const DAYS=['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY'] as const;
const DAY_LABELS=['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo'];
function cell(value: string | number | null, format: DashboardValueFormat='text'): DashboardReportCell { return {value,format}; }
function metrics(value: unknown, fields: readonly Field[]): DashboardReportMetric[] {
  const record=obj(value);
  return fields.map(([key,label,format,nullable,signed])=>({label,format,value:number(record[key],format,nullable,signed)}));
}
function cells(value: unknown, fields: readonly Field[]): DashboardReportCell[] { return metrics(value,fields).map(({value,format})=>cell(value,format)); }
function bookingMetrics(value: unknown, rates=false): DashboardReportMetric[] {
  const record=obj(value), values=metrics(record,BOOKING_FIELDS);
  const sum=values.slice(1).reduce((total,item)=>total+(item.value as number),0);
  equal(sum,record['total']);
  return rates?[...values,...metrics(record,RATE_FIELDS)]:values;
}
function withoutIds(record: JsonObject, fields: readonly string[]): void { for(const field of fields) if(record[field]!==null && record[field]!==undefined) invalid(); }
function unique(set: Set<string>, value: string): void { if(set.has(value)) invalid(); set.add(value); }
function financial(record: JsonObject, cash=false): void { equal(record['currency'],'BRL'); if(cash) equal(record['accountingBasis'],'CASH'); }
function maxBucketEnd(from: string, to: string, granularity: DashboardReportQuery['granularity']): string {
  const d=new Date(from+'T00:00:00Z');
  if(granularity==='DAY') return from;
  if(granularity==='WEEK') d.setUTCDate(d.getUTCDate()+(7-d.getUTCDay())%7);
  else { d.setUTCMonth(d.getUTCMonth()+1,0); }
  const end=d.toISOString().slice(0,10);
  return end<to?end:to;
}
export function validateDashboardReport(kind: DashboardReportKind, query: DashboardReportQuery, value: unknown): DashboardReportView {
  validateDashboardReportQuery(kind,query);
  const definition=dashboardReportDefinition(kind), record=obj(value);
  const generatedAt=instant(record['generatedAt']);
  const from=definition.dated?day(record['from']):null,to=definition.dated?day(record['to']):null;
  if(definition.dated){equal(from,query.from);equal(to,query.to);}
  const zone=definition.dated?timezone(record['timezone']):null;
  let basis:string|null=null;
  let summary:DashboardReportMetric[]=[];
  let columns:string[]=[];
  let rows:DashboardReportCell[][]=[];
  const seen=new Set<string>();
  function table(prefix: string[], fields: readonly Field[]): void {columns=[...prefix,...fields.map(f=>f[1])];}
  switch(kind){
    case 'bookingTrend':
    case 'financialTrend': {
      equal(record['granularity'],query.granularity);
      const isCash=kind==='financialTrend';
      if(isCash){financial(record,true);basis='Regime de caixa: movimentações efetivadas no período.';}
      else withoutIds(record,['professionalId','serviceId']);
      const fields=isCash?CASH_FIELDS:BOOKING_FIELDS;
      table(['Período'],fields);
      let expected=query.from;
      for(const raw of array(record['points'])){
        const p=obj(raw),start=day(p['from']),end=day(p['to']);
        equal(start,expected);equal(end,maxBucketEnd(start,query.to,query.granularity));
        if(start>end || end>query.to) invalid();
        if(!isCash) bookingMetrics(p);
        rows.push([cell(rangeLabel(start,end)),...cells(p,fields)]);
        expected=nextDay(end);
      }
      equal(expected,nextDay(query.to));if(!rows.length) invalid();
      if(!isCash) summary=[{label:'Agendamentos no período',value:rows.reduce((n,r)=>n+(r[1].value as number),0),format:'count'}];
      break;
    }
    case 'occupancy': {
      equal(record['capacityBasis'],'CURRENT_SCHEDULE_PROJECTION');withoutIds(record,['professionalId']);
      const professionals=array(record['professionals']);equal(count(record['professionalCount']),professionals.length);
      for(const raw of professionals){const p=obj(raw);unique(seen,uuid(p['professionalId']));metrics(p['metrics'],OCCUPANCY_FIELDS);}
      summary=[{label:'Profissionais considerados',value:professionals.length,format:'count'},...metrics(record['totals'],OCCUPANCY_FIELDS)];
      basis='Projeção da agenda atual, não uma reconstrução histórica de capacidade. Ocupação sem capacidade disponível aparece como indisponível.';
      break;
    }
    case 'financialSummary':
      financial(record,true);summary=metrics(record['financial'],CASH_FIELDS);
      basis='Regime de caixa: movimentações efetivadas no período.';break;
    case 'receivables':
      financial(record);equal(record['balanceBasis'],'CURRENT_NON_CANCELLED_RECEIVABLES');summary=metrics(record,RECEIVABLE_FIELDS);
      basis='Posição atual da carteira, sem filtro de período. Valores consideram recebíveis não cancelados.';break;
    case 'paymentMethods':
      financial(record);summary=metrics(record,PAYMENT_TOTALS);table(['Meio de pagamento'],PAYMENT_FIELDS);
      for(const raw of array(record['methods'])){
        const p=obj(raw),method=text(p['method']);if(!Object.prototype.hasOwnProperty.call(METHODS,method)) invalid();unique(seen,method);
        rows.push([cell(METHODS[method]),...cells(p,PAYMENT_FIELDS)]);
      }break;
    case 'serviceRevenue':
    case 'professionalRevenue':
      financial(record,true);withoutIds(record,['professionalId','serviceId']);
      equal(record['dimension'],kind==='serviceRevenue'?'SERVICE':'PROFESSIONAL');
      summary=metrics(record['totals'],REVENUE_FIELDS);basis='Regime de caixa: movimentações efetivadas no período.';
      table([kind==='serviceRevenue'?'Serviço':'Profissional'],REVENUE_FIELDS);
      for(const raw of array(record['items'])){
        const p=obj(raw);unique(seen,uuid(p['id']));rows.push([cell(humanName(p['name'])),...cells(p['metrics'],REVENUE_FIELDS)]);
      }equal(count(record['itemCount']),rows.length);break;
    case 'servicePerformance':
    case 'professionalPerformance':
      withoutIds(record,['professionalId','serviceId']);
      table([kind==='servicePerformance'?'Serviço':'Profissional','Minutos concluídos'],[...BOOKING_FIELDS,...RATE_FIELDS]);
      for(const raw of array(record['items'])){
        const p=obj(raw);unique(seen,uuid(p['id']));
        rows.push([cell(humanName(p['name'])),cell(count(p['completedMinutes']),'count'),...bookingMetrics(p['bookings'],true)]);
      }
      equal(count(record['itemCount']),rows.length);break;
    case 'customers':
      summary=metrics(record,CUSTOMER_FIELDS);break;
    case 'demand':{
      withoutIds(record,['professionalId','serviceId']);table(['Dia da semana','Horário'],[...BOOKING_FIELDS,...RATE_FIELDS]);
      let total=0;
      for(const raw of array(record['items'])){
        const p=obj(raw),iso=count(p['isoDayOfWeek']),hour=count(p['hour']);
        if(iso<1||iso>7||hour>23) invalid();
        equal(p['dayOfWeek'],DAYS[iso-1]);unique(seen,iso+':'+hour);
        const values=bookingMetrics(p['bookings'],true);total+=values[0].value as number;
        rows.push([cell(DAY_LABELS[iso-1]),cell(String(hour).padStart(2,'0')+':00'),...values]);
      }
      equal(total,count(record['totalBookings']));summary=[{label:'Agendamentos no período',value:total,format:'count'}];break;
    }
    default:return invalid();
  }
  return {kind,from,to,timezone:zone,generatedAt,basis,metrics:summary,columns,rows};
}

export function formatDashboardCell(item: DashboardReportCell): string {
  if(item.value===null) return '—';
  if(typeof item.value==='string') return item.value;
  if(item.format==='money') return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(item.value);
  if(item.format==='percent') return new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(item.value)+'%';
  return new Intl.NumberFormat('pt-BR',{maximumFractionDigits:item.format==='count'?0:2}).format(item.value);
}
