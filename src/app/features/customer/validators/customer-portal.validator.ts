import type {
  CustomerBookingStatus, CustomerLinkConfirmation, CustomerLinkDetails, CustomerLinkRequest, CustomerLinkState, CustomerLinkStatus,
  CustomerPaymentMethod, CustomerPaymentSource, CustomerPaymentStatus, CustomerPortalBooking, CustomerPortalPage,
  CustomerPortalPayment, CustomerPortalProfile, CustomerPortalSpa, CustomerSpaStatus
} from '../models/customer-portal.model';

function invalid(): never { throw new Error('Resposta do portal do cliente inválida.'); }
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 1000) return invalid();
  return value;
}
export function customerId(value: unknown): string {
  const id = text(value);
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
    || id === '00000000-0000-0000-0000-000000000000') return invalid();
  return id.toLowerCase();
}
export function customerSpaSlug(value: unknown): string {
  const slug = text(value);
  if (slug.length > 150 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return invalid();
  return slug;
}
export function customerLinkSlug(value: string): string { return customerSpaSlug(value.trim().toLowerCase()); }
function sameId(value: unknown, expected: string): string {
  const id = customerId(value);
  if (id !== customerId(expected)) return invalid();
  return id;
}
function instant(value: unknown): string {
  const date = text(value);
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?Z$/.test(date)
    || !Number.isFinite(Date.parse(date))) return invalid();
  const day = new Date(date.slice(0,10)+'T00:00:00Z');
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0,10) !== date.slice(0,10)) return invalid();
  return date;
}
function nullableInstant(value: unknown): string | null { return value === null ? null : instant(value); }
function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) return invalid();
  return value;
}
function bool(value: unknown): boolean {
  if (typeof value !== 'boolean') return invalid();
  return value;
}
function choice<T extends string>(value: unknown, values: readonly T[]): T {
  return values.find(item => item === value) ?? invalid();
}
function cents(value: unknown, allowNegative = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || (!allowNegative && value < 0)) return invalid();
  const amount = Math.round(value * 100);
  if (!Number.isSafeInteger(amount) || Math.abs(amount / 100 - value) > 1e-8) return invalid();
  return amount;
}
const bookingStatuses: readonly CustomerBookingStatus[] = ['PENDING_CONFIRMATION','CONFIRMED','CANCELLED','COMPLETED','NO_SHOW','EXPIRED'];
const spaStatuses: readonly CustomerSpaStatus[] = ['TRIAL','ACTIVE','SUSPENDED','CANCELLED'];
const methods: readonly CustomerPaymentMethod[] = ['PIX','CASH','CREDIT_CARD','DEBIT_CARD','BANK_TRANSFER','OTHER'];
const sources: readonly CustomerPaymentSource[] = ['MANUAL','ONLINE'];
const paymentStatuses: readonly CustomerPaymentStatus[] = ['RECEIVED','REFUNDED','PARTIALLY_REFUNDED','INCONSISTENT'];
const linkStatuses: readonly CustomerLinkStatus[] = ['PENDING','APPROVED','REJECTED','CANCELLED','EXPIRED'];
const linkStates: readonly CustomerLinkState[] = [...linkStatuses,'CONFIRMED','AUTHORIZATION_EXPIRED','AUTHORIZATION_REVOKED','AUTHORIZATION_UNAVAILABLE'];

export function validateCustomerPagination(page: number, size: number): void {
  integer(page,0,10000); integer(size,1,100);
}
export function validateCustomerProfile(value: unknown, expectedUser: string): CustomerPortalProfile {
  const row = object(value);
  const email = text(row['email']);
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return invalid();
  return {userId:sameId(row['userId'],expectedUser),fullName:text(row['fullName']),email,
    emailVerifiedAt:instant(row['emailVerifiedAt']),createdAt:instant(row['createdAt'])};
}
export function validateCustomerSpa(value: unknown): CustomerPortalSpa {
  const row = object(value);
  return {tenantId:customerId(row['tenantId']),name:text(row['name']),slug:customerSpaSlug(row['slug']),
    status:choice(row['status'],spaStatuses),linkedAt:instant(row['linkedAt'])};
}
export function validateCustomerBooking(value: unknown, expectedId?: string, tenantId?: string): CustomerPortalBooking {
  const row = object(value);
  const startAt=instant(row['startAt']),endAt=instant(row['endAt']);
  if (Date.parse(endAt)<=Date.parse(startAt)) return invalid();
  return {id:expectedId?sameId(row['id'],expectedId):customerId(row['id']),
    tenantId:tenantId?sameId(row['tenantId'],tenantId):customerId(row['tenantId']),
    spaName:text(row['spaName']),spaSlug:customerSpaSlug(row['spaSlug']),serviceName:text(row['serviceName']),
    startAt,endAt,status:choice(row['status'],bookingStatuses),durationMinutes:integer(row['durationMinutes'],1),
    price:cents(row['price'])/100};
}
export function validateCustomerPayment(value: unknown, expectedId?: string, tenantId?: string): CustomerPortalPayment {
  const row=object(value);
  const amount=cents(row['amount']),refunded=cents(row['refundedAmount']),net=cents(row['netAmount'],true);
  const state=choice(row['status'],paymentStatuses);
  const expectedState=refunded===0?'RECEIVED':refunded===amount?'REFUNDED':refunded<amount?'PARTIALLY_REFUNDED':'INCONSISTENT';
  const count=integer(row['refundCount']);
  const last=nullableInstant(row['lastRefundedAt']);
  if (amount<=0 || amount-refunded!==net || state!==expectedState
    || (refunded===0)!==(count===0) || (count===0)!==(last===null)) return invalid();
  const currency=text(row['currency']);
  if (!/^[A-Z]{3}$/.test(currency)) return invalid();
  return {id:expectedId?sameId(row['id'],expectedId):customerId(row['id']),
    tenantId:tenantId?sameId(row['tenantId'],tenantId):customerId(row['tenantId']),
    bookingId:customerId(row['bookingId']),spaName:text(row['spaName']),spaSlug:customerSpaSlug(row['spaSlug']),
    serviceName:text(row['serviceName']),amount:amount/100,refundedAmount:refunded/100,netAmount:net/100,currency,
    method:choice(row['method'],methods),source:choice(row['source'],sources),status:state,refundCount:count,
    receivedAt:instant(row['receivedAt']),lastRefundedAt:last};
}
export function validateCustomerPage<T>(value: unknown, page: number, size: number,
  parse: (value: unknown) => T, identity: (row: T) => string): CustomerPortalPage<T> {
  validateCustomerPagination(page,size);
  const row=object(value);
  if (row['page']!==page || row['size']!==size || !Array.isArray(row['items'])) return invalid();
  const items=row['items'].map(parse);const hasNext=bool(row['hasNext']);
  if (items.length>size || (hasNext && items.length!==size) || new Set(items.map(identity)).size!==items.length) return invalid();
  return {items,page,size,hasNext};
}
function linkBase(row: Record<string,unknown>) {
  const createdAt=instant(row['createdAt']),expiresAt=instant(row['expiresAt']);
  if (Date.parse(expiresAt)<=Date.parse(createdAt)) return invalid();
  return {requestId:customerId(row['requestId']),tenantId:customerId(row['tenantId']),createdAt,expiresAt,
    reviewedAt:nullableInstant(row['reviewedAt'])};
}
export function validateCustomerLinkRequest(value: unknown): CustomerLinkRequest {
  const row=object(value);
  return {...linkBase(row),status:choice(row['status'],linkStatuses)};
}
export function validateCustomerLinkDetails(value: unknown, expectedId: string, expectedTenant?: string): CustomerLinkDetails {
  const row=object(value),base=linkBase(row);
  sameId(base.requestId,expectedId);if(expectedTenant) sameId(base.tenantId,expectedTenant);
  const status=choice(row['status'],linkStates),linked=bool(row['linked']),canConfirm=bool(row['canConfirm']);
  const confirmedAt=nullableInstant(row['confirmedAt']),authorizationExpiresAt=nullableInstant(row['authorizationExpiresAt']);
  if (canConfirm !== (status==='APPROVED' && !linked)) return invalid();
  return {...base,status,linked,canConfirm,confirmedAt,authorizationExpiresAt};
}
export function validateCustomerLinkConfirmation(value: unknown, tenantId: string): CustomerLinkConfirmation {
  const row=object(value);
  return {linkId:customerId(row['linkId']),tenantId:sameId(row['tenantId'],tenantId),linkedAt:instant(row['linkedAt'])};
}
