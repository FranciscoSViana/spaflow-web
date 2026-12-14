import {
  CommonModule
} from '@angular/common';

import {
  Component,
  signal
} from '@angular/core';

import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import {
  provideRouter,
  RouterModule
} from '@angular/router';

import {
  EMPTY,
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

import {
  AccessQueryService
} from '../../access/services/access-query.service';

import {
  SupportGrantService
} from '../../access/services/support-grant.service';

import {
  PlatformTenantService
} from '../services/platform-tenant';

import {
  PlatformAccessSessionService,
  PlatformAccessSessionSnapshot
} from '../access/platform-access-session.service';

import {
  Overview
} from './overview';

@Component({
  selector: 'app-platform-tenant-summary',
  standalone: false,
  template: ''
})
class PlatformTenantSummaryStubComponent { }

describe('Overview', () => {

  let fixture: ComponentFixture<Overview>;

  let component: Overview;

  const ownerId =
    '11111111-1111-4111-8111-111111111111';

  const anotherOwnerId =
    '22222222-2222-4222-8222-222222222222';

  const context = Object.freeze({
    authenticationContext: 'PLATFORM' as const
  });

  const currentSession =
    signal<PlatformAccessSessionSnapshot | null>(null);

  const accessQuery = {

    findPlatformUsers: vi.fn(),

    findPlatformRoles: vi.fn(),

    findPlatformPermissions: vi.fn()
  };

  const supportGrants = {

    findAll: vi.fn()
  };

  const tenants = {

    list: vi.fn()
  };

  const sessions = {

    context,

    capture: vi.fn(),

    isCurrent: vi.fn()
  };

  function createComponent(): void {

    fixture = TestBed.createComponent(Overview);

    component = fixture.componentInstance;

    fixture.detectChanges();
  }

  function page(totalElements: number) {

    return {
      content: [],
      page: 0,
      size: 10,
      totalElements,
      totalPages: Math.ceil(totalElements / 10)
    };
  }

  beforeEach(async () => {

    vi.resetAllMocks();

    currentSession.set({
      userId: ownerId,
      generation: 1
    });

    sessions.capture.mockImplementation(
      () => currentSession()
    );

    sessions.isCurrent.mockImplementation(
      (
        snapshot: PlatformAccessSessionSnapshot | null
      ) => {

        const current = currentSession();

        return current !== null

          && snapshot !== null

          && current.userId === snapshot.userId

          && current.generation === snapshot.generation;
      }
    );

    tenants.list.mockReturnValue(
      of(page(12))
    );

    accessQuery.findPlatformUsers.mockReturnValue(
      of(page(8))
    );

    accessQuery.findPlatformRoles.mockReturnValue(
      of([
        { id: 'role-1' },
        { id: 'role-2' }
      ])
    );

    accessQuery.findPlatformPermissions.mockReturnValue(
      of([
        { code: 'permission-1' },
        { code: 'permission-2' },
        { code: 'permission-3' }
      ])
    );

    supportGrants.findAll.mockImplementation(
      (
        _context: unknown,
        query: { status?: string }
      ) => of(
        page(
          query.status === 'ACTIVE'
            ? 4
            : 20
        )
      )
    );

    await TestBed.configureTestingModule({

      declarations: [
        Overview,
        PlatformTenantSummaryStubComponent
      ],

      imports: [
        CommonModule,
        RouterModule
      ],

      providers: [

        provideRouter([]),

        {
          provide: AccessQueryService,
          useValue: accessQuery
        },

        {
          provide: SupportGrantService,
          useValue: supportGrants
        },

        {
          provide: PlatformTenantService,
          useValue: tenants
        },

        {
          provide: PlatformAccessSessionService,
          useValue: sessions
        }
      ],

      errorOnUnknownElements: true,

      errorOnUnknownProperties: true

    }).compileComponents();
  });

  it('should create the platform dashboard', () => {

    createComponent();

    expect(component).toBeTruthy();
  });

  it('should load all six indicators', () => {

    createComponent();

    expect(component.dashboard()).toEqual({

      tenants: {
        value: 12,
        error: false
      },

      users: {
        value: 8,
        error: false
      },

      activeSupportGrants: {
        value: 4,
        error: false
      },

      totalSupportGrants: {
        value: 20,
        error: false
      },

      roles: {
        value: 2,
        error: false
      },

      permissions: {
        value: 3,
        error: false
      }
    });

    expect(component.cards()).toHaveLength(6);

    expect(component.loading()).toBe(false);

    expect(component.hasErrors()).toBe(false);

    expect(component.updatedAt()).not.toBeNull();
  });

  it('should use platform authentication context', () => {

    createComponent();

    expect(
      accessQuery.findPlatformUsers
    ).toHaveBeenCalledWith(
      context,
      {
        page: 0,
        size: 10
      }
    );

    expect(
      accessQuery.findPlatformRoles
    ).toHaveBeenCalledWith(context);

    expect(
      accessQuery.findPlatformPermissions
    ).toHaveBeenCalledWith(context);

    expect(
      supportGrants.findAll
    ).toHaveBeenCalledWith(
      context,
      {
        page: 0,
        size: 10,
        status: 'ACTIVE'
      }
    );
  });

  it('should obtain tenant total without loading every page', () => {

    createComponent();

    expect(tenants.list).toHaveBeenCalledTimes(1);

    expect(tenants.list).toHaveBeenCalledWith({
      page: 0,
      size: 10
    });

    expect(
      component.dashboard()?.tenants.value
    ).toBe(12);
  });

  it('should query support grants independently', () => {

    createComponent();

    expect(
      supportGrants.findAll
    ).toHaveBeenCalledTimes(2);

    expect(
      supportGrants.findAll
    ).toHaveBeenCalledWith(
      context,
      {
        page: 0,
        size: 10
      }
    );

    expect(
      component.dashboard()?.activeSupportGrants.value
    ).toBe(4);

    expect(
      component.dashboard()?.totalSupportGrants.value
    ).toBe(20);
  });

  it('should preserve zero as a valid indicator', () => {

    tenants.list.mockReturnValue(
      of(page(0))
    );

    createComponent();

    expect(
      component.dashboard()?.tenants
    ).toEqual({
      value: 0,
      error: false
    });
  });

  it.each([
    -1,
    1.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1
  ])(
    'should reject invalid numeric indicator %s',
    value => {

      tenants.list.mockReturnValue(
        of(page(value))
      );

      createComponent();

      expect(
        component.dashboard()?.tenants
      ).toEqual({
        value: null,
        error: true
      });

      expect(component.hasErrors()).toBe(true);
    }
  );

  it('should reject a numeric string', () => {

    tenants.list.mockReturnValue(
      of({
        totalElements: '12'
      })
    );

    createComponent();

    expect(
      component.dashboard()?.tenants.error
    ).toBe(true);
  });

  it('should handle a null response', () => {

    tenants.list.mockReturnValue(
      of(null)
    );

    createComponent();

    expect(
      component.dashboard()?.tenants.error
    ).toBe(true);
  });

  it('should handle an empty observable', () => {

    tenants.list.mockReturnValue(EMPTY);

    createComponent();

    expect(
      component.dashboard()?.tenants
    ).toEqual({
      value: null,
      error: true
    });

    expect(component.loading()).toBe(false);
  });

  it('should handle synchronous request errors', () => {

    tenants.list.mockImplementation(() => {

      throw new Error('Invalid request');
    });

    createComponent();

    expect(
      component.dashboard()?.tenants.error
    ).toBe(true);

    expect(component.loading()).toBe(false);
  });

  it('should preserve available indicators after partial failure', () => {

    tenants.list.mockReturnValue(
      throwError(() => new Error('Unavailable'))
    );

    createComponent();

    expect(component.hasErrors()).toBe(true);

    expect(
      component.dashboard()?.tenants
    ).toEqual({
      value: null,
      error: true
    });

    expect(
      component.dashboard()?.users.value
    ).toBe(8);

    expect(
      component.dashboard()?.roles.value
    ).toBe(2);

    expect(component.loading()).toBe(false);
  });

  it('should handle failure of all requests', () => {

    const failure = throwError(
      () => new Error('Unavailable')
    );

    tenants.list.mockReturnValue(failure);

    accessQuery.findPlatformUsers.mockReturnValue(failure);

    accessQuery.findPlatformRoles.mockReturnValue(failure);

    accessQuery.findPlatformPermissions.mockReturnValue(failure);

    supportGrants.findAll.mockReturnValue(failure);

    createComponent();

    expect(component.cards()).toHaveLength(6);

    expect(
      component.cards().every(
        card => card.indicator.error
      )
    ).toBe(true);

    expect(component.loading()).toBe(false);
  });

  it('should reload the indicators', () => {

    createComponent();

    tenants.list.mockReturnValue(
      of(page(25))
    );

    component.reload();

    expect(
      component.dashboard()?.tenants.value
    ).toBe(25);

    expect(tenants.list).toHaveBeenCalledTimes(2);
  });

  it('should recover from a previous request failure', () => {

    tenants.list.mockReturnValue(
      throwError(() => new Error('Unavailable'))
    );

    createComponent();

    expect(component.hasErrors()).toBe(true);

    tenants.list.mockReturnValue(
      of(page(15))
    );

    component.reload();

    expect(component.hasErrors()).toBe(false);

    expect(
      component.dashboard()?.tenants.value
    ).toBe(15);
  });

  it('should prevent concurrent reloads', () => {

    const pending = new Subject<
      ReturnType<typeof page>
    >();

    tenants.list.mockReturnValue(pending);

    createComponent();

    expect(component.loading()).toBe(true);

    component.reload();

    expect(tenants.list).toHaveBeenCalledTimes(1);

    pending.next(page(12));

    expect(component.loading()).toBe(false);
  });

  it('should not initialize twice', () => {

    createComponent();

    component.ngOnInit();

    expect(tenants.list).toHaveBeenCalledTimes(1);
  });

  it('should not query without a valid session', () => {

    currentSession.set(null);

    createComponent();

    expect(component.sessionValid()).toBe(false);

    expect(component.dashboard()).toBeNull();

    expect(component.cards()).toHaveLength(0);

    expect(tenants.list).not.toHaveBeenCalled();

    expect(
      accessQuery.findPlatformUsers
    ).not.toHaveBeenCalled();

    expect(
      supportGrants.findAll
    ).not.toHaveBeenCalled();
  });

  it('should prevent reload without a valid session', () => {

    currentSession.set(null);

    createComponent();

    component.reload();

    expect(tenants.list).not.toHaveBeenCalled();
  });

  it('should clear data after session termination', () => {

    createComponent();

    expect(component.dashboard()).not.toBeNull();

    currentSession.set(null);

    fixture.detectChanges();

    expect(component.dashboard()).toBeNull();

    expect(component.updatedAt()).toBeNull();

    expect(component.cards()).toHaveLength(0);

    expect(component.loading()).toBe(false);
  });

  it('should reload after authentication', () => {

    currentSession.set(null);

    createComponent();

    currentSession.set({
      userId: ownerId,
      generation: 2
    });

    fixture.detectChanges();

    expect(component.sessionValid()).toBe(true);

    expect(
      component.dashboard()?.tenants.value
    ).toBe(12);

    expect(tenants.list).toHaveBeenCalledTimes(1);
  });

  it('should reload after session generation changes', () => {

    createComponent();

    tenants.list.mockReturnValue(
      of(page(30))
    );

    currentSession.set({
      userId: ownerId,
      generation: 2
    });

    fixture.detectChanges();

    expect(
      component.dashboard()?.tenants.value
    ).toBe(30);

    expect(tenants.list).toHaveBeenCalledTimes(2);
  });

  it('should reload after platform user changes', () => {

    createComponent();

    tenants.list.mockReturnValue(
      of(page(40))
    );

    currentSession.set({
      userId: anotherOwnerId,
      generation: 2
    });

    fixture.detectChanges();

    expect(
      component.dashboard()?.tenants.value
    ).toBe(40);

    expect(tenants.list).toHaveBeenCalledTimes(2);
  });

  it('should discard responses from an obsolete session', () => {

    const previousRequest = new Subject<
      ReturnType<typeof page>
    >();

    tenants.list.mockReturnValue(previousRequest);

    createComponent();

    tenants.list.mockReturnValue(
      of(page(50))
    );

    currentSession.set({
      userId: anotherOwnerId,
      generation: 2
    });

    fixture.detectChanges();

    previousRequest.next(page(999));

    previousRequest.complete();

    expect(
      component.dashboard()?.tenants.value
    ).toBe(50);
  });

  it('should reject a response before the session effect runs', () => {

    const pending = new Subject<
      ReturnType<typeof page>
    >();

    tenants.list.mockReturnValue(pending);

    createComponent();

    currentSession.set(null);

    pending.next(page(999));

    expect(component.dashboard()).toBeNull();

    expect(component.cards()).toHaveLength(0);
  });

  it('should cancel pending requests on destruction', () => {

    const pending = new Subject<
      ReturnType<typeof page>
    >();

    tenants.list.mockReturnValue(pending);

    createComponent();

    expect(pending.observed).toBe(true);

    fixture.destroy();

    expect(pending.observed).toBe(false);

    pending.next(page(999));

    expect(component.dashboard()).toBeNull();

    expect(component.loading()).toBe(false);
  });

  it('should render all dashboard cards', () => {

    createComponent();

    const element: HTMLElement =
      fixture.nativeElement;

    expect(
      element.querySelectorAll('.dashboard-card')
    ).toHaveLength(6);

    expect(element.textContent).toContain(
      'Estabelecimentos'
    );

    expect(element.textContent).toContain(
      'Concessões de suporte ativas'
    );
  });

  it('should render an unavailable indicator without showing zero', () => {

    tenants.list.mockReturnValue(
      throwError(() => new Error('Unavailable'))
    );

    createComponent();

    const element: HTMLElement =
      fixture.nativeElement;

    const firstCard =
      element.querySelector('.dashboard-card');

    expect(firstCard?.textContent).toContain('—');

    expect(firstCard?.textContent).toContain(
      'Indicador indisponível'
    );

    expect(
      element.querySelector('[role="alert"]')
    ).not.toBeNull();
  });

  it('should disable refresh while loading', () => {

    tenants.list.mockReturnValue(
      new Subject()
    );

    createComponent();

    const element: HTMLElement =
      fixture.nativeElement;

    const button =
      element.querySelector<HTMLButtonElement>(
        '.dashboard-refresh'
      );

    expect(button?.disabled).toBe(true);
  });

  it('should reload through the refresh button', () => {

    createComponent();

    tenants.list.mockReturnValue(
      of(page(60))
    );

    const element: HTMLElement =
      fixture.nativeElement;

    element
      .querySelector<HTMLButtonElement>(
        '.dashboard-refresh'
      )
      ?.click();

    fixture.detectChanges();

    expect(
      component.dashboard()?.tenants.value
    ).toBe(60);
  });

  // =====================================================
  // PLATFORM TENANT SUMMARY COMPOSITION
  // =====================================================

  it('should render the tenant summary for a valid platform session', () => {

    createComponent();

    const element: HTMLElement =
      fixture.nativeElement;

    expect(
      element.querySelectorAll(
        'app-platform-tenant-summary'
      )
    ).toHaveLength(1);
  });

  it('should not render the tenant summary without a valid session', () => {

    currentSession.set(null);

    createComponent();

    const element: HTMLElement =
      fixture.nativeElement;

    expect(
      element.querySelector(
        'app-platform-tenant-summary'
      )
    ).toBeNull();
  });

  it('should remove the tenant summary after session termination', () => {

    createComponent();

    const element: HTMLElement =
      fixture.nativeElement;

    expect(
      element.querySelector(
        'app-platform-tenant-summary'
      )
    ).not.toBeNull();

    currentSession.set(null);

    fixture.detectChanges();

    expect(
      element.querySelector(
        'app-platform-tenant-summary'
      )
    ).toBeNull();
  });

  it('should render the tenant summary after authentication', () => {

    currentSession.set(null);

    createComponent();

    const element: HTMLElement =
      fixture.nativeElement;

    expect(
      element.querySelector(
        'app-platform-tenant-summary'
      )
    ).toBeNull();

    currentSession.set({
      userId: ownerId,
      generation: 2
    });

    fixture.detectChanges();

    expect(
      element.querySelectorAll(
        'app-platform-tenant-summary'
      )
    ).toHaveLength(1);
  });
});
