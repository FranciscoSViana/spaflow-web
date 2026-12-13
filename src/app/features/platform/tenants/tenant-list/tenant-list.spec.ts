import { CommonModule } from '@angular/common';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import {
  provideRouter,
  RouterModule
} from '@angular/router';

import {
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

import { TenantList } from './tenant-list';

import {
  PlatformTenant,
  PlatformTenantPage
} from '../../models/platform-tenant';

import {
  PlatformTenantService
} from '../../services/platform-tenant';

describe('TenantList', () => {

  let fixture: ComponentFixture<TenantList>;

  let component: TenantList;

  const list = vi.fn();

  const tenant: PlatformTenant = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Spa da Lu',
    slug: 'spa-da-lu',
    status: 'ACTIVE',
    timezone: 'America/Sao_Paulo',
    createdAt: '2026-12-01T12:00:00Z',
    updatedAt: '2026-12-01T12:00:00Z'
  };

  function page(
    number = 0,
    size = 10,
    total = 25
  ): PlatformTenantPage {

    return {
      content: total > 0 ? [tenant] : [],
      page: number,
      size,
      totalElements: total,
      totalPages: Math.ceil(total / size)
    };
  }

  beforeEach(async () => {

    list.mockReset();

    list.mockReturnValue(of(page()));

    await TestBed.configureTestingModule({

      declarations: [TenantList],

      imports: [
        CommonModule,
        RouterModule
      ],

      providers: [
        provideRouter([]),
        {
          provide: PlatformTenantService,
          useValue: { list }
        }
      ],

      errorOnUnknownElements: true,

      errorOnUnknownProperties: true

    }).compileComponents();
  });

  function create(): void {

    fixture =
      TestBed.createComponent(TenantList);

    component = fixture.componentInstance;

    fixture.detectChanges();
  }

  it('should create the component', () => {

    create();

    expect(component).toBeTruthy();
  });

  it('should request the first page on initialization', () => {

    create();

    expect(list)
      .toHaveBeenCalledExactlyOnceWith({
        page: 0,
        size: 10
      });
  });

  it('should expose the returned tenants', () => {

    create();

    expect(component.tenants())
      .toEqual([tenant]);
  });

  it('should render tenant information', () => {

    create();

    const text =
      fixture.nativeElement.textContent;

    expect(text).toContain(tenant.name);

    expect(text).toContain(tenant.slug);

    expect(text).toContain(tenant.timezone);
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

    expect(
      component.statusLabel('UNKNOWN_STATUS')
    ).toBe('UNKNOWN_STATUS');
  });

  it('should handle a missing status label', () => {

    create();

    expect(component.statusLabel(''))
      .toBe('Não informado');
  });

  it('should render the tenant details link', () => {

    create();

    const link =
      fixture.nativeElement.querySelector(
        '.detail-link'
      );

    expect(link.getAttribute('href')).toBe(
      `/platform/tenants/${tenant.id}`
    );
  });

  it('should expose pagination metadata', () => {

    create();

    expect(component.totalElements()).toBe(25);

    expect(component.totalPages()).toBe(3);

    expect(component.page()).toBe(0);
  });

  it('should disable previous navigation on the first page', () => {

    create();

    expect(component.canGoPrevious())
      .toBe(false);

    component.previousPage();

    expect(list).toHaveBeenCalledTimes(1);
  });

  it('should request the next page', () => {

    create();

    list.mockReturnValue(of(page(1)));

    component.nextPage();

    expect(list).toHaveBeenLastCalledWith({
      page: 1,
      size: 10
    });

    expect(component.page()).toBe(1);
  });

  it('should request the previous page', () => {

    list.mockReturnValue(of(page(1)));

    create();

    list.mockReturnValue(of(page(0)));

    component.previousPage();

    expect(list).toHaveBeenLastCalledWith({
      page: 0,
      size: 10
    });
  });

  it('should disable next navigation on the last page', () => {

    list.mockReturnValue(of(page(2)));

    create();

    expect(component.canGoNext())
      .toBe(false);

    component.nextPage();

    expect(list).toHaveBeenCalledTimes(1);
  });

  it('should calculate the visible range', () => {

    list.mockReturnValue(of(page(1)));

    create();

    expect(component.firstElement()).toBe(11);

    expect(component.lastElement()).toBe(11);
  });

  it('should reload the current page', () => {

    list.mockReturnValue(of(page(1)));

    create();

    component.reload();

    expect(list).toHaveBeenLastCalledWith({
      page: 1,
      size: 10
    });

    expect(list).toHaveBeenCalledTimes(2);
  });

  it.each([20, 50])(
    'should change the page size to %s',
    size => {

      create();

      list.mockReturnValue(
        of(page(0, size))
      );

      const select =
        fixture.nativeElement.querySelector(
          '#tenant-page-size'
        ) as HTMLSelectElement;

      select.value = String(size);

      select.dispatchEvent(
        new Event('change')
      );

      expect(list).toHaveBeenLastCalledWith({
        page: 0,
        size
      });

      expect(component.pageSize()).toBe(size);
    }
  );

  it('should ignore an unsupported page size', () => {

    create();

    const select =
      document.createElement('select');

    const option =
      document.createElement('option');

    option.value = '1000';

    select.appendChild(option);

    select.value = '1000';

    select.addEventListener(
      'change',
      event => component.changePageSize(event)
    );

    select.dispatchEvent(new Event('change'));

    expect(list).toHaveBeenCalledTimes(1);

    expect(component.pageSize()).toBe(10);
  });

  it('should render the empty state', () => {

    list.mockReturnValue(
      of(page(0, 10, 0))
    );

    create();

    expect(component.tenants()).toEqual([]);

    expect(component.firstElement()).toBe(0);

    expect(component.lastElement()).toBe(0);

    expect(component.canGoNext()).toBe(false);

    expect(fixture.nativeElement.textContent)
      .toContain(
        'Nenhum estabelecimento encontrado'
      );
  });

  it('should display loading while the request is pending', () => {

    const pending =
      new Subject<PlatformTenantPage>();

    list.mockReturnValue(pending);

    create();

    expect(component.loading()).toBe(true);

    expect(fixture.nativeElement.textContent)
      .toContain(
        'Carregando estabelecimentos'
      );

    pending.next(page());

    pending.complete();

    fixture.detectChanges();

    expect(component.loading()).toBe(false);
  });

  it('should prevent duplicate reload while loading', () => {

    list.mockReturnValue(
      new Subject<PlatformTenantPage>()
    );

    create();

    component.reload();

    expect(list).toHaveBeenCalledTimes(1);
  });

  it.each([401, 403, 404, 500, 0])(
    'should safely handle HTTP error %s',
    status => {

      list.mockReturnValue(
        throwError(() => new HttpErrorResponse({
          status,
          error: {
            message: 'Sensitive backend details'
          }
        }))
      );

      create();

      expect(component.loading()).toBe(false);

      expect(component.error()).not.toBeNull();

      expect(component.tenants()).toEqual([]);

      expect(
        fixture.nativeElement.querySelector(
          '[role="alert"]'
        )
      ).not.toBeNull();

      expect(fixture.nativeElement.textContent)
        .not.toContain(
          'Sensitive backend details'
        );
    }
  );

  it('should recover after a failed request', () => {

    list.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 503
      }))
    );

    create();

    expect(component.error()).not.toBeNull();

    list.mockReturnValue(of(page()));

    component.reload();

    expect(component.error()).toBeNull();

    expect(component.tenants()).toEqual([tenant]);
  });

  it('should clear previous data while reloading', () => {

    create();

    const pending =
      new Subject<PlatformTenantPage>();

    list.mockReturnValue(pending);

    component.reload();

    expect(component.tenants()).toEqual([]);

    expect(component.loading()).toBe(true);
  });

  it('should recover when the requested page no longer exists', () => {

    list
      .mockReturnValueOnce(of({
        content: [],
        page: 2,
        size: 10,
        totalElements: 5,
        totalPages: 1
      }))
      .mockReturnValueOnce(of(page(0, 10, 5)));

    create();

    expect(list).toHaveBeenCalledTimes(2);

    expect(list).toHaveBeenLastCalledWith({
      page: 0,
      size: 10
    });

    expect(component.page()).toBe(0);
  });

  it('should unsubscribe when destroyed', () => {

    const pending =
      new Subject<PlatformTenantPage>();

    list.mockReturnValue(pending);

    create();

    expect(pending.observed).toBe(true);

    fixture.destroy();

    expect(pending.observed).toBe(false);
  });
});
