import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import {
  Observable,
  map,
  throwError
} from 'rxjs';

import { environment } from '../../../../environments/environment';

import {
  withAuthenticationContext
} from '../../../core/auth/context/authentication-context';

import {
  BOOKING_POLICY_FIELDS,
  TenantBookingPolicy,
  TenantDomain,
  TenantSettingsRequest,
  TenantSettingsResponse,
  isBookingPolicy,
  isSettingsRequest,
  isTenantUuid,
  normalizeHostname
} from '../models/platform-tenant-configuration';

@Injectable({
  providedIn: 'root'
})
export class PlatformTenantConfigurationService {

  private readonly http = inject(HttpClient);

  private readonly baseUrl =
    `${environment.apiUrl}/admin/tenants`;

  getSettings(
    tenantId: string
  ): Observable<TenantSettingsResponse> {

    if (!isTenantUuid(tenantId)) {
      return this.invalidTenant();
    }

    return this.http.get<TenantSettingsResponse>(
      `${this.baseUrl}/${tenantId}/settings`,
      this.options()
    ).pipe(
      map(response => this.validateSettings(
        tenantId,
        response
      ))
    );
  }

  updateSettings(
    tenantId: string,
    request: TenantSettingsRequest
  ): Observable<TenantSettingsResponse> {

    if (!isTenantUuid(tenantId)) {
      return this.invalidTenant();
    }

    if (!isSettingsRequest(request)) {
      return this.invalidRequest();
    }

    const body: TenantSettingsRequest = {
      publicName: request.publicName.trim(),
      logoUrl: request.logoUrl,
      primaryColor: request.primaryColor,
      secondaryColor: request.secondaryColor,
      whatsappPhone: request.whatsappPhone,
      contactEmail: request.contactEmail,
      paymentPolicy: request.paymentPolicy,
      pendingTtlMinutes: request.pendingTtlMinutes
    };

    return this.http.put<TenantSettingsResponse>(
      `${this.baseUrl}/${tenantId}/settings`,
      body,
      this.options()
    ).pipe(
      map(response => this.validateSettings(
        tenantId,
        response
      ))
    );
  }

  getBookingPolicy(
    tenantId: string
  ): Observable<TenantBookingPolicy> {

    if (!isTenantUuid(tenantId)) {
      return this.invalidTenant();
    }

    return this.http.get<TenantBookingPolicy>(
      `${this.baseUrl}/${tenantId}/booking-policy`,
      this.options()
    ).pipe(
      map(response => this.validatePolicy(response))
    );
  }

  updateBookingPolicy(
    tenantId: string,
    request: TenantBookingPolicy
  ): Observable<TenantBookingPolicy> {

    if (!isTenantUuid(tenantId)) {
      return this.invalidTenant();
    }

    if (!isBookingPolicy(request)) {
      return this.invalidRequest();
    }

    const body = Object.fromEntries(
      BOOKING_POLICY_FIELDS.map(field => [
        field.key,
        request[field.key]
      ])
    ) as unknown as TenantBookingPolicy;

    return this.http.put<TenantBookingPolicy>(
      `${this.baseUrl}/${tenantId}/booking-policy`,
      body,
      this.options()
    ).pipe(
      map(response => this.validatePolicy(response))
    );
  }

  listDomains(
    tenantId: string
  ): Observable<readonly TenantDomain[]> {

    if (!isTenantUuid(tenantId)) {
      return this.invalidTenant();
    }

    return this.http.get<TenantDomain[]>(
      `${this.baseUrl}/${tenantId}/domains`,
      this.options()
    ).pipe(
      map(response => {

        if (!Array.isArray(response)) {
          throw new Error('Resposta de domínios inválida.');
        }

        const domains = response.map(domain =>
          this.validateDomain(tenantId, domain)
        );

        const ids = new Set(
          domains.map(domain => domain.id.toLowerCase())
        );

        if (ids.size !== domains.length) {
          throw new Error('Resposta de domínios inconsistente.');
        }

        return domains;
      })
    );
  }

  registerDomain(
    tenantId: string,
    hostname: string
  ): Observable<TenantDomain> {

    if (!isTenantUuid(tenantId)) {
      return this.invalidTenant();
    }

    const normalized = normalizeHostname(hostname);

    if (!normalized) {
      return this.invalidRequest();
    }

    return this.http.post<TenantDomain>(
      `${this.baseUrl}/${tenantId}/domains`,
      { hostname: normalized },
      this.options()
    ).pipe(
      map(response => {

        const domain = this.validateDomain(
          tenantId,
          response
        );

        if (domain.hostname !== normalized) {
          throw new Error('Hostname retornado inconsistente.');
        }

        return domain;
      })
    );
  }

  private options() {
    return {
      context: withAuthenticationContext('PLATFORM')
    };
  }

  private validateSettings(
    tenantId: string,
    response: TenantSettingsResponse
  ): TenantSettingsResponse {

    if (
      !isSettingsRequest(response)
      || !this.matchesTenant(response.tenantId, tenantId)
    ) {
      throw new Error('Resposta de configurações inválida.');
    }

    return response;
  }

  private validatePolicy(
    response: TenantBookingPolicy
  ): TenantBookingPolicy {

    if (!isBookingPolicy(response)) {
      throw new Error('Resposta de política inválida.');
    }

    return response;
  }

  private validateDomain(
    tenantId: string,
    domain: TenantDomain
  ): TenantDomain {

    if (
      !domain
      || !isTenantUuid(domain.id)
      || !this.matchesTenant(domain.tenantId, tenantId)
      || typeof domain.hostname !== 'string'
      || normalizeHostname(domain.hostname) !== domain.hostname
      || typeof domain.primary !== 'boolean'
      || !this.isDate(domain.createdAt)
      || (
        domain.verifiedAt !== null
        && !this.isDate(domain.verifiedAt)
      )
    ) {
      throw new Error('Resposta de domínio inválida.');
    }

    return domain;
  }

  private matchesTenant(
    actual: unknown,
    expected: string
  ): boolean {

    return isTenantUuid(actual)
      && actual.toLowerCase() === expected.toLowerCase();
  }

  private isDate(value: unknown): boolean {
    return typeof value === 'string'
      && Number.isFinite(Date.parse(value));
  }

  private invalidTenant(): Observable<never> {
    return throwError(() =>
      new Error('Identificador do estabelecimento inválido.')
    );
  }

  private invalidRequest(): Observable<never> {
    return throwError(() =>
      new Error('Dados da configuração inválidos.')
    );
  }
}
