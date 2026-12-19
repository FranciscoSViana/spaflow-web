import { isTenantPermissionUuid } from '../../../../core/auth/validators/tenant-permission-response.validator';
import { Customer, CustomerPage } from '../models/customer.model';
import { CustomerRequest } from '../requests/customer.request';

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Resposta de clientes inválida.');
  }
  return value as Record<string, unknown>;
}

function required(value: unknown, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    throw new Error('Campo obrigatório inválido.');
  }
  return value.trim();
}

function optional(value: unknown, max: number): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > max) throw new Error('Campo inválido.');
  return value.trim() || null;
}

function instant(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value)
      || !/(Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) {
    throw new Error('Data de cliente inválida.');
  }
  return value;
}

export function normalizeRecordNumber(value: unknown): string {
  if (typeof value !== 'string' || !/^[1-9]\d{0,18}$/.test(value)
      || (value.length === 19 && value > '9223372036854775807')) {
    throw new Error('Número de registro inválido. Verifique a atualização do servidor.');
  }
  return value;
}

export function customerLabel(customer: Customer): string {
  return normalizeRecordNumber(customer.recordNumber).padStart(6, '0') + ' — ' + customer.fullName;
}

export function normalizeCustomer(value: unknown): Customer {
  const data = object(value);
  if (!isTenantPermissionUuid(data['id'])) throw new Error('Cliente inválido.');
  return Object.freeze({
    id: data['id'],
    recordNumber: normalizeRecordNumber(data['recordNumber']),
    fullName: required(data['fullName'], 150),
    phone: required(data['phone'], 20),
    email: optional(data['email'], 254),
    notes: optional(data['notes'], 5000),
    createdAt: instant(data['createdAt']),
    updatedAt: instant(data['updatedAt'])
  });
}

export function normalizeCustomerPage(value: unknown, requestedPage: number, requestedSize: number): CustomerPage {
  const data = object(value);
  const meta = data['page'] === undefined ? data : object(data['page']);
  function integer(key: string): number {
    const n = meta[key];
    if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) {
      throw new Error('Paginação de clientes inválida.');
    }
    return n;
  }
  const number = integer('number'), size = integer('size');
  const totalElements = integer('totalElements'), totalPages = integer('totalPages');
  const raw = data['content'];
  if (number !== requestedPage || size !== requestedSize || !Array.isArray(raw)
      || raw.length > size || totalPages !== Math.ceil(totalElements / size)
      || raw.length !== Math.min(size, Math.max(0, totalElements - number * size))) {
    throw new Error('Paginação de clientes inconsistente.');
  }
  const content = raw.map(normalizeCustomer);
  if (new Set(content.map(c => c.id.toLowerCase())).size !== content.length
      || new Set(content.map(c => c.recordNumber)).size !== content.length) {
    throw new Error('Registros de clientes duplicados.');
  }
  return Object.freeze({ content: Object.freeze(content), number, size, totalElements, totalPages });
}

export function normalizeCustomerRequest(value: CustomerRequest): CustomerRequest {
  const fullName = required(value.fullName, 150);
  const phone = required(value.phone, 20).replace(/[\s().-]/g, '');
  const email = optional(value.email, 254);
  const notes = optional(value.notes, 5000);
  if (!/^\+?\d{10,15}$/.test(phone)) throw new Error('Informe um telefone válido.');
  if (email !== null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Informe um e-mail válido.');
  }
  return Object.freeze({ fullName, phone, email, notes });
}
