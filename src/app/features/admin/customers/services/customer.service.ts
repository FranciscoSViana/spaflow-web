import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, defer, map } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { withAuthenticationContext } from '../../../../core/auth/context/authentication-context';
import { TENANT_PERMISSIONS, TenantPermissionCode } from '../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../core/auth/services/tenant-action-authorization.service';
import { isTenantPermissionUuid } from '../../../../core/auth/validators/tenant-permission-response.validator';
import { Customer, CustomerPage } from '../models/customer.model';
import { CustomerRequest } from '../requests/customer.request';
import { normalizeCustomer, normalizeCustomerPage, normalizeCustomerRequest } from '../validators/customer.validator';

@Injectable()
export class CustomerService {
  private readonly http = inject(HttpClient);
  private readonly authorization = inject(TenantActionAuthorizationService);
  private readonly endpoint = `${environment.apiUrl}/customers`;
  private readonly read = TENANT_PERMISSIONS.CUSTOMERS_READ;

  private require(permissions: readonly TenantPermissionCode[]): void {
    if (!this.authorization.canExecute(permissions)) throw new Error('Acesso a clientes não autorizado.');
  }

  private execute<T>(permissions: readonly TenantPermissionCode[], operation: () => Observable<unknown>, validate: (value: unknown) => T): Observable<T> {
    return defer(() => {
      this.require(permissions);
      return operation().pipe(map(value => {
        this.require(permissions);
        return validate(value);
      }));
    });
  }

  private url(id: string): string {
    if (!isTenantPermissionUuid(id)) throw new Error('Cliente inválido.');
    return `${this.endpoint}/${id}`;
  }

  list(search = '', page = 0, size = 20): Observable<CustomerPage> {
    return this.execute([this.read], () => {
      if (!Number.isSafeInteger(page) || page < 0 || !Number.isInteger(size)
          || size < 1 || size > 100 || search.length > 254) throw new Error('Consulta inválida.');
      const params = new HttpParams().set('search', search.trim()).set('page', page).set('size', size);
      return this.http.get<unknown>(this.endpoint, { params, context: withAuthenticationContext('TENANT') });
    }, value => normalizeCustomerPage(value, page, size));
  }

  get(id: string): Observable<Customer> {
    return this.execute([this.read], () =>
      this.http.get<unknown>(this.url(id), { context: withAuthenticationContext('TENANT') }),
      value => this.matchId(value, id));
  }

  create(request: CustomerRequest): Observable<Customer> {
    return this.execute([this.read, TENANT_PERMISSIONS.CUSTOMERS_CREATE], () =>
      this.http.post<unknown>(this.endpoint, normalizeCustomerRequest(request), { context: withAuthenticationContext('TENANT') }), normalizeCustomer);
  }

  update(id: string, request: CustomerRequest): Observable<Customer> {
    return this.execute([this.read, TENANT_PERMISSIONS.CUSTOMERS_UPDATE], () =>
      this.http.put<unknown>(this.url(id), normalizeCustomerRequest(request), { context: withAuthenticationContext('TENANT') }),
      value => this.matchId(value, id));
  }

  private matchId(value: unknown, id: string): Customer {
    const customer = normalizeCustomer(value);
    if (customer.id.toLowerCase() !== id.toLowerCase()) throw new Error('Identidade do cliente inconsistente.');
    return customer;
  }
}
