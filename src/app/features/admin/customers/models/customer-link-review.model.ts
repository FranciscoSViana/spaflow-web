export const CUSTOMER_LINK_REVIEW_STATUS = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'EXPIRED'] as const;
export type CustomerLinkReviewStatus = typeof CUSTOMER_LINK_REVIEW_STATUS[number];
export interface CustomerLinkReview {
  readonly requestId: string;
  readonly tenantId: string;
  readonly status: CustomerLinkReviewStatus;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly reviewedAt: string | null;
}
export const CUSTOMER_LINK_REVIEW_LABELS: Readonly<Record<CustomerLinkReviewStatus, string>> = {
  PENDING: 'Pendente', APPROVED: 'Autorizada', REJECTED: 'Recusada', CANCELLED: 'Cancelada', EXPIRED: 'Expirada'
};
