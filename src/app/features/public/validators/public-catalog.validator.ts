import { PublicProfessional, PublicService, PublicSlot, PublicTenant } from '../models/public-catalog.model';

function invalid(): never {
  throw new Error('Resposta pública inválida.');
}

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}

function requiredText(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return invalid();
  return value;
}

function optionalText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') return invalid();
  return value;
}

export function validatePublicSlug(value: string): string {
  if (value.length > 150 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) return invalid();
  return value;
}

export function validatePublicId(value: unknown): string {
  const id = requiredText(value);
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)
    || id.toLowerCase() === '00000000-0000-0000-0000-000000000000') return invalid();
  return id;
}

export function validatePublicDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return invalid();
  const parsed = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return invalid();
  return value;
}

function positiveMinutes(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) return invalid();
  return value;
}

function price(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return invalid();
  return value;
}

function unique<T>(value: unknown, parse: (row: unknown) => T, key: (row: T) => string): readonly T[] {
  if (!Array.isArray(value)) return invalid();
  const rows = value.map(parse);
  if (new Set(rows.map(key)).size !== rows.length) return invalid();
  return rows;
}

export function validatePublicTenant(value: unknown, slug: string): PublicTenant {
  const row = object(value);
  if (row['slug'] !== slug) return invalid();
  const timezone = requiredText(row['timezone']);
  try { new Intl.DateTimeFormat('en', { timeZone: timezone }).format(); }
  catch { return invalid(); }
  return {
    slug: validatePublicSlug(slug), publicName: requiredText(row['publicName']),
    logoUrl: optionalText(row['logoUrl']), primaryColor: optionalText(row['primaryColor']),
    secondaryColor: optionalText(row['secondaryColor']), timezone
  };
}

export function validatePublicServices(value: unknown): readonly PublicService[] {
  return unique(value, item => {
    const row = object(item);
    return { id: validatePublicId(row['id']), name: requiredText(row['name']),
      description: optionalText(row['description']), category: optionalText(row['category']),
      durationMinutes: positiveMinutes(row['durationMinutes']), price: price(row['price']) };
  }, row => row.id);
}

export function validatePublicProfessionals(value: unknown, serviceId: string): readonly PublicProfessional[] {
  return unique(value, item => {
    const row = object(item);
    if (row['serviceId'] !== serviceId) return invalid();
    return { id: validatePublicId(row['id']), fullName: requiredText(row['fullName']),
      biography: optionalText(row['biography']), serviceId,
      price: price(row['price']), durationMinutes: positiveMinutes(row['durationMinutes']) };
  }, row => row.id);
}

function instant(value: unknown): string {
  const text = requiredText(value);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(text)
    || !Number.isFinite(Date.parse(text))) return invalid();
  validatePublicDate(text.slice(0,10));
  return text;
}

export function tenantDate(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = (type: string): string => parts.find(p => p.type === type)?.value ?? '';
  return validatePublicDate(part('year') + '-' + part('month') + '-' + part('day'));
}

export function validatePublicSlots(value: unknown, date: string, timezone: string): readonly PublicSlot[] {
  return unique(value, item => {
    const row = object(item);
    const start = instant(row['start']);
    const end = instant(row['end']);
    if (Date.parse(start) >= Date.parse(end) || tenantDate(new Date(start), timezone) !== date) return invalid();
    return { start, end };
  }, row => String(Date.parse(row.start)));
}
