import { CommonModule } from '@angular/common';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import {
  ActivatedRoute,
  ParamMap,
  RouterModule,
  convertToParamMap,
  provideRouter
} from '@angular/router';

import {
  BehaviorSubject,
  Subject,
  of,
  throwError
} from 'rxjs';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { TenantDetail } from './tenant-detail';

import {
  PlatformTenant
} from '../../models/platform-tenant';

import {
  PlatformTenantService
} from '../../services/platform-tenant';

describe('TenantDetail', () => {

  let fixture: ComponentFixture<TenantDetail>;

  let component: TenantDetail;

  let params: BehaviorSubject<ParamMap>;

  const findById = vi.fn();

  const tenantId =
    '11111111-1111-4111-8111-111111111111';

  const otherId =
    '22222222-2222-4222-8222-222222222222';

  const tenant: PlatformTenant = {
    id: tenantId,
    recordNumber: '42',
    name: 'Spa da Lu',
    slug: 'spa-da-lu',
    status: 'ACTIVE',
    timezone: 'America/Sao_Paulo',
    createdAt: '2026-12-01T12:00:00Z',
    updatedAt: '2026-12-02T15:00:00Z'
  };

  beforeEach(async () => {

    findById.mockReset();

    findById.mockReturnValue(of(tenant));

    params = new BehaviorSubject(
      convertToParamMap({ tenantId })
    );

    await TestBed.configureTestingModule({

      declarations: [TenantDetail],

      imports: [
        CommonModule,
        RouterModule
      ],

      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: params.asObservable()
          }
        },
        {
          provide: PlatformTenantService,
          useValue: { findById }
        }
      ],

      errorOnUnknownElements: true,

      errorOnUnknownProperties: true

    }).compileComponents();
  });

  function create(): void {

    fixture =
      TestBed.createComponent(TenantDetail);

    component = fixture.componentInstance;

    fixture.detectChanges();
  }

  it('should create the component', () => {

    create();

    expect(component).toBeTruthy();
  });

  it('should load the tenant from the route identifier', () => {

    create();

    expect(findById)
      .toHaveBeenCalledExactlyOnceWith(
        tenantId
      );
  });

  it('should expose the returned tenant', () => {

    create();

    expect(component.tenant()).toEqual(tenant);
  });

  it('should render tenant information', () => {

    create();

    const text =
      fixture.nativeElement.textContent;

    expect(text).toContain(tenant.name);

    expect(text).toContain(tenant.slug);

    expect(text).toContain(tenant.timezone);

    expect(text).toContain('000042');

    expect(text).not.toContain(tenant.id);
  });

  it('should not expose the technical UUID when the record number is unavailable', () => {

    findById.mockReturnValue(of({
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      status: tenant.status,
      timezone: tenant.timezone,
      createdAt: tenant.createdAt,
      updatedAt: tenant.updatedAt
    }));

    create();

    const text = fixture.nativeElement.textContent;

    expect(text).toContain('Registro indisponível');
    expect(text).not.toContain(tenant.id);
  });

  it('should render the active status', () => {

    create();

    const status =
      fixture.nativeElement.querySelector(
        '.status-label--active'
      );

    expect(status.textContent)
      .toContain('Ativo');
  });

  it('should preserve an unknown status', () => {

    create();

    expect(component.statusLabel('UNKNOWN'))
      .toBe('UNKNOWN');
  });

  it('should handle a missing status label', () => {

    create();

    expect(component.statusLabel(''))
      .toBe('Não informado');
  });

  it('should render dates in UTC', () => {

    create();

    const text =
      fixture.nativeElement.textContent;

    expect(text).toContain('01/12/2026 12:00');

    expect(text).toContain('02/12/2026 15:00');
  });

  it('should render a link back to the list', () => {

    create();

    const links = Array.from(
      fixture.nativeElement.querySelectorAll('a')
    ) as HTMLAnchorElement[];

    expect(
      links.some(link =>
        link.getAttribute('href')
        === '/platform/tenants'
      )
    ).toBe(true);
  });

  it.each([
    '',
    'invalid',
    '../another-tenant',
    `${tenantId}/settings`,
    `${tenantId}?query=true`,
    `%2e%2e/${tenantId}`
  ])(
    'should reject invalid route identifier %j',
    id => {

      params.next(
        convertToParamMap({
          tenantId: id
        })
      );

      create();

      expect(findById).not.toHaveBeenCalled();

      expect(component.error()).not.toBeNull();

      expect(component.tenant()).toBeNull();
    }
  );

  it('should reject a missing route identifier', () => {

    params.next(convertToParamMap({}));

    create();

    expect(findById).not.toHaveBeenCalled();

    expect(component.error()).not.toBeNull();
  });

  it('should reject a mismatched response identifier', () => {

    findById.mockReturnValue(of({
      ...tenant,
      id: otherId
    }));

    create();

    expect(component.tenant()).toBeNull();

    expect(component.error()).not.toBeNull();
  });

  it('should accept a case-insensitive UUID match', () => {

    const id =
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    params.next(
      convertToParamMap({
        tenantId: id.toUpperCase()
      })
    );

    findById.mockReturnValue(of({
      ...tenant,
      id
    }));

    create();

    expect(component.tenant()?.id).toBe(id);

    expect(component.error()).toBeNull();
  });

  it('should reject a null response', () => {

    findById.mockReturnValue(of(null));

    create();

    expect(component.tenant()).toBeNull();

    expect(component.error()).not.toBeNull();
  });

  it('should display the loading state', () => {

    const pending =
      new Subject<PlatformTenant>();

    findById.mockReturnValue(pending);

    create();

    expect(component.loading()).toBe(true);

    expect(fixture.nativeElement.textContent)
      .toContain('Carregando estabelecimento');

    pending.next(tenant);

    pending.complete();

    expect(component.loading()).toBe(false);
  });

  it('should reload the current tenant', () => {

    create();

    component.reload();

    expect(findById).toHaveBeenCalledTimes(2);

    expect(findById)
      .toHaveBeenLastCalledWith(tenantId);
  });

  it('should prevent duplicate reload while loading', () => {

    findById.mockReturnValue(
      new Subject<PlatformTenant>()
    );

    create();

    component.reload();

    expect(findById).toHaveBeenCalledTimes(1);
  });

  it('should load another tenant when the route changes', () => {

    create();

    findById.mockReturnValue(of({
      ...tenant,
      id: otherId,
      name: 'Outro Spa'
    }));

    params.next(
      convertToParamMap({
        tenantId: otherId
      })
    );

    expect(findById)
      .toHaveBeenLastCalledWith(otherId);

    expect(component.tenant()?.id)
      .toBe(otherId);
  });

  it('should cancel the previous request after a route change', () => {

    const pending =
      new Subject<PlatformTenant>();

    findById.mockReturnValue(pending);

    create();

    expect(pending.observed).toBe(true);

    findById.mockReturnValue(of({
      ...tenant,
      id: otherId
    }));

    params.next(
      convertToParamMap({
        tenantId: otherId
      })
    );

    expect(pending.observed).toBe(false);

    pending.next(tenant);

    expect(component.tenant()?.id)
      .toBe(otherId);
  });

  it('should ignore repeated route identifiers', () => {

    create();

    params.next(
      convertToParamMap({ tenantId })
    );

    expect(findById).toHaveBeenCalledTimes(1);
  });

  it.each([401, 403, 404, 500, 0])(
    'should safely handle HTTP error %s',
    status => {

      findById.mockReturnValue(
        throwError(() => new HttpErrorResponse({
          status,
          error: {
            message: 'Sensitive internal details'
          }
        }))
      );

      create();

      expect(component.loading()).toBe(false);

      expect(component.tenant()).toBeNull();

      expect(component.error()).not.toBeNull();

      expect(
        fixture.nativeElement.querySelector(
          '[role="alert"]'
        )
      ).not.toBeNull();

      expect(fixture.nativeElement.textContent)
        .not.toContain(
          'Sensitive internal details'
        );
    }
  );

  it('should recover after a failed request', () => {

    findById.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 503
      }))
    );

    create();

    expect(component.error()).not.toBeNull();

    findById.mockReturnValue(of(tenant));

    component.reload();

    expect(component.error()).toBeNull();

    expect(component.tenant()).toEqual(tenant);
  });

  it('should clear previous data while reloading', () => {

    create();

    findById.mockReturnValue(
      new Subject<PlatformTenant>()
    );

    component.reload();

    expect(component.tenant()).toBeNull();

    expect(component.loading()).toBe(true);
  });

  it('should unsubscribe when destroyed', () => {

    const pending =
      new Subject<PlatformTenant>();

    findById.mockReturnValue(pending);

    create();

    expect(pending.observed).toBe(true);

    fixture.destroy();

    expect(pending.observed).toBe(false);
  });
});
