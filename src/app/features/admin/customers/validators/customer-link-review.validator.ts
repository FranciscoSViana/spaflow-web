import { isTenantPermissionUuid } from '../../../../core/auth/validators/tenant-permission-response.validator';
import { CUSTOMER_LINK_REVIEW_STATUS, CustomerLinkReview, CustomerLinkReviewStatus } from '../models/customer-link-review.model';

function invalid(): never { throw new Error('Resposta de revisão de vínculo inválida.'); }

export function normalizeLinkReviewReference(value: string): string {
  const reference = value.trim().toLowerCase();
  if (!isTenantPermissionUuid(reference)) throw new Error('Referência da solicitação inválida.');
  return reference;
}

function instant(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(value)
      || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 19) !== value.slice(0, 19)) return invalid();
  return value;
}

export function normalizeCustomerLinkReview(value: unknown, requestId: string, tenantId: string): CustomerLinkReview {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const dto = value as Record<string, unknown>;
  if (!isTenantPermissionUuid(requestId) || !isTenantPermissionUuid(tenantId) ||
      dto['requestId'] !== requestId || dto['tenantId'] !== tenantId) return invalid();
  const status = dto['status'] as CustomerLinkReviewStatus;
  if (!CUSTOMER_LINK_REVIEW_STATUS.includes(status)) return invalid();
  const createdAt = instant(dto['createdAt']);
  const expiresAt = instant(dto['expiresAt']);
  const reviewedAt = dto['reviewedAt'] === null ? null : instant(dto['reviewedAt']);
  if (Date.parse(expiresAt) <= Date.parse(createdAt) ||
      (reviewedAt !== null && Date.parse(reviewedAt) < Date.parse(createdAt)) ||
      ((status === 'APPROVED' || status === 'REJECTED') !== (reviewedAt !== null)) ||
      (reviewedAt !== null && Date.parse(reviewedAt) >= Date.parse(expiresAt))) return invalid();
  return Object.freeze({ requestId, tenantId, status, createdAt, expiresAt, reviewedAt });
}
