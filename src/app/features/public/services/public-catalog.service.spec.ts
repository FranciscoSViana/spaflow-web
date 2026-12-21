import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import { PublicCatalogService } from './public-catalog.service';
import { PROFESSIONAL, PROFESSIONAL_ID, SERVICE, SERVICE_ID, TENANT } from '../tests/public-catalog.fixture';

describe('PublicCatalogService', () => {
  let service: PublicCatalogService;
  let http: HttpTestingController;
  const base = environment.apiUrl + '/public/spa-da-lu';
  beforeEach(() => {
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    service=TestBed.inject(PublicCatalogService);
    http=TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('reads tenant without an authorization header', async () => {
    const p=firstValueFrom(service.tenant(TENANT.slug));
    const r=http.expectOne(base);
    expect(r.request.method).toBe('GET');
    expect(r.request.headers.has('Authorization')).toBe(false);
    r.flush(TENANT);
    expect(await p).toEqual(TENANT);
  });
  it('reads services from the selected slug',async () => {
    const p=firstValueFrom(service.services(TENANT.slug));
    http.expectOne(base+'/services').flush([SERVICE]);
    expect(await p).toEqual([SERVICE]);
  });
  it('passes only the service identifier for professionals',async () => {
    const p=firstValueFrom(service.professionals(TENANT.slug,SERVICE_ID));
    const r=http.expectOne(req=>req.url===base+'/professionals');
    expect(r.request.params.keys()).toEqual(['serviceId']);
    expect(r.request.params.get('serviceId')).toBe(SERVICE_ID);
    r.flush([PROFESSIONAL]);expect(await p).toEqual([PROFESSIONAL]);
  });
  it('passes exact availability parameters without a business write',async () => {
    const p=firstValueFrom(service.slots(TENANT.slug,SERVICE_ID,PROFESSIONAL_ID,'2026-12-19',TENANT.timezone));
    const r=http.expectOne(req=>req.url===base+'/availability');
    expect(r.request.method).toBe('GET');expect(r.request.body).toBeNull();
    expect(r.request.params.keys().sort()).toEqual(['date','professionalId','serviceId']);
    expect(r.request.params.get('date')).toBe('2026-12-19');
    expect(r.request.params.get('professionalId')).toBe(PROFESSIONAL_ID);
    expect(r.request.params.get('serviceId')).toBe(SERVICE_ID);
    r.flush([]);expect(await p).toEqual([]);
  });
  it('rejects invalid slug without HTTP',async () => {
    await expect(firstValueFrom(service.tenant('../admin'))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('rejects invalid date without HTTP',async () => {
    await expect(firstValueFrom(service.slots(TENANT.slug,SERVICE_ID,PROFESSIONAL_ID,'2026-02-30',TENANT.timezone))).rejects.toThrow();
    http.expectNone(()=>true);
  });
  it('rejects a wrong tenant response without retry',async () => {
    const p=firstValueFrom(service.tenant(TENANT.slug));const rejected=expect(p).rejects.toThrow();
    http.expectOne(base).flush({...TENANT,slug:'other'});await rejected;http.expectNone(()=>true);
  });
});
