import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, defer, map } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { AuthService } from '../../../../core/auth/services/auth';
import { withAuthenticationContext } from '../../../../core/auth/context/authentication-context';
import { TENANT_PERMISSIONS } from '../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { isTenantPermissionUuid } from '../../../../core/auth/validators/tenant-permission-response.validator';
import { CustomerLinkReview } from '../models/customer-link-review.model';
import { normalizeLinkReviewReference, normalizeCustomerLinkReview } from '../validators/customer-link-review.validator';

@Injectable()
export class CustomerLinkReviewService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly authorization = inject(TenantActionAuthorizationService);
  private readonly endpoint = `${environment.apiUrl}/customers/link-requests`;

  private session(): { tenantId: string; key: string } | null {
    const user = this.auth.user('TENANT');
    const generation = this.auth.generation('TENANT');
    if (!this.auth.hasRole(['TENANT_OWNER'], 'TENANT') ||
        !this.authorization.canRead(TENANT_PERMISSIONS.CUSTOMERS_READ) ||
        !user || user.context !== 'TENANT' || !isTenantPermissionUuid(user.tenantId) ||
        !isTenantPermissionUuid(user.userId) || !Number.isSafeInteger(generation) || generation < 0) return null;
    return { tenantId: user.tenantId, key: `${user.userId}:${user.tenantId}:${generation}` };
  }

  private require(expected?: string): { tenantId: string; key: string } {
    const session = this.session();
    if (!session || (expected !== undefined && expected !== session.key)) throw new Error('Sessão administrativa inválida.');
    return session;
  }

  find(reference: string): Observable<CustomerLinkReview> {
    return defer(() => {
      const session = this.require();
      const requestId = normalizeLinkReviewReference(reference);
      return this.http.get<unknown>(`${this.endpoint}/${requestId}`, { context: withAuthenticationContext('TENANT'), observe: 'response' }).pipe(map(response => {
        this.require(session.key);
        if (response.status !== 200) throw new Error('Resposta de consulta inválida.');
        return normalizeCustomerLinkReview(response.body, requestId, session.tenantId);
      }));
    });
  }

  approve(reference: string, customerId: string): Observable<CustomerLinkReview> {
    return defer(() => {
      const session = this.require();
      const requestId = normalizeLinkReviewReference(reference);
      if (!isTenantPermissionUuid(customerId)) throw new Error('Cliente inválido.');
      return this.http.post<unknown>(`${this.endpoint}/${requestId}/approve`, { customerId },
        { context: withAuthenticationContext('TENANT'), observe: 'response' }).pipe(map(response => {
        this.require(session.key);
        if (response.status !== 200) throw new Error('Resposta de aprovação inválida.');
        const review = normalizeCustomerLinkReview(response.body, requestId, session.tenantId);
        if (review.status !== 'APPROVED') throw new Error('Aprovação não confirmada.');
        return review;
      }));
    });
  }

  reject(reference: string): Observable<void> {
    return defer(() => {
      const session = this.require();
      const requestId = normalizeLinkReviewReference(reference);
      return this.http.post<unknown>(`${this.endpoint}/${requestId}/reject`, null,
        { context: withAuthenticationContext('TENANT'), observe: 'response' }).pipe(map(response => {
        this.require(session.key);
        if (response.status !== 204 || response.body !== null) throw new Error('Recusa não confirmada.');
      }));
    });
  }
}
