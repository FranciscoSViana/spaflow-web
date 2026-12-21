import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { defer, map, Observable, take, throwIfEmpty, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PublicProfessional, PublicService, PublicSlot, PublicTenant } from '../models/public-catalog.model';
import { validatePublicDate, validatePublicId, validatePublicProfessionals, validatePublicServices, validatePublicSlots, validatePublicSlug, validatePublicTenant } from '../validators/public-catalog.validator';

@Injectable({ providedIn: 'root' })
export class PublicCatalogService {
  private readonly http = inject(HttpClient);
  private url(slug: string): string {
    return environment.apiUrl + '/public/' + validatePublicSlug(slug);
  }
  private get<T>(url: string, params: HttpParams, parse: (value: unknown) => T): Observable<T> {
    return this.http.get<unknown>(url, { params }).pipe(timeout(30000), take(1),
      throwIfEmpty(() => new Error('Resposta pública vazia.')), map(parse));
  }
  tenant(slug: string): Observable<PublicTenant> {
    return defer(() => this.get(this.url(slug), new HttpParams(), value => validatePublicTenant(value, slug)));
  }
  services(slug: string): Observable<readonly PublicService[]> {
    return defer(() => this.get(this.url(slug) + '/services', new HttpParams(), validatePublicServices));
  }
  professionals(slug: string, serviceId: string): Observable<readonly PublicProfessional[]> {
    return defer(() => this.get(this.url(slug) + '/professionals',
      new HttpParams().set('serviceId', validatePublicId(serviceId)), value => validatePublicProfessionals(value, serviceId)));
  }
  slots(slug: string, serviceId: string, professionalId: string, date: string, timezone: string): Observable<readonly PublicSlot[]> {
    return defer(() => this.get(this.url(slug) + '/availability',
      new HttpParams().set('serviceId', validatePublicId(serviceId)).set('professionalId', validatePublicId(professionalId))
        .set('date', validatePublicDate(date)), value => validatePublicSlots(value, date, timezone)));
  }
}
