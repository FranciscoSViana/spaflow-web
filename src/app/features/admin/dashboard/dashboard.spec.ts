import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import {
  CommonModule
} from '@angular/common';

import {
  ReactiveFormsModule
} from '@angular/forms';

import {
  signal
} from '@angular/core';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  EMPTY,
  Subject,
  of,
  throwError
} from 'rxjs';

import {
  Dashboard
} from './dashboard';

import {
  TenantSessionService,
  TenantSessionSnapshot
} from '../services/tenant-session.service';

import {
  OperationalDashboardService
} from './services/operational-dashboard.service';

import {
  OperationalDashboard
} from './models/operational-dashboard.model';

import {
  OperationalDashboardQueryRequest
} from './requests/operational-dashboard-query.request';

describe('Dashboard', () => {

  let fixture: ComponentFixture<Dashboard>;

  let component: Dashboard;

  const initialSession: TenantSessionSnapshot = {

    userId: '11111111-1111-4111-8111-111111111111',

    tenantId: '22222222-2222-4222-8222-222222222222',

    generation: 1
  };

  const session =
    signal<TenantSessionSnapshot | null>(
      initialSession
    );

  const sessions = {

    capture: () => session(),

    isCurrent: (
      snapshot: TenantSessionSnapshot | null
    ) => {

      const current = session();

      return !!snapshot

        && !!current

        && snapshot.userId === current.userId

        && snapshot.tenantId === current.tenantId

        && snapshot.generation === current.generation;
    }
  };

  const service = {

    summarize: vi.fn()
  };

  function response(
    query: OperationalDashboardQueryRequest
  ): OperationalDashboard {

    return {

      from: query.from,

      to: query.to,

      timezone: 'America/Sao_Paulo',

      generatedAt: '2026-12-14T12:00:00Z',

      professionalId: null,

      serviceId: null,

      bookings: {

        total: 10,

        pendingConfirmation: 1,

        confirmed: 3,

        completed: 3,

        cancelled: 1,

        noShow: 1,

        expired: 1,

        upcoming: 2,

        completionRate: 30,

        cancellationRate: 10,

        noShowRate: 10,

        expirationRate: 10
      }
    };
  }

  beforeEach(async () => {

    session.set(initialSession);

    service.summarize.mockReset();

    service.summarize.mockImplementation(

      (query: OperationalDashboardQueryRequest) =>

        of(response(query))
    );

    await TestBed.configureTestingModule({

      declarations: [

        Dashboard
      ],

      imports: [

        CommonModule,

        ReactiveFormsModule
      ],

      providers: [

        {
          provide: OperationalDashboardService,

          useValue: service
        },

        {
          provide: TenantSessionService,

          useValue: sessions
        }
      ],

      errorOnUnknownElements: true,

      errorOnUnknownProperties: true

    }).compileComponents();
  });

  function create(): void {

    fixture = TestBed.createComponent(Dashboard);

    component = fixture.componentInstance;

    fixture.detectChanges();
  }

  it('should create the dashboard', () => {

    create();

    expect(component).toBeTruthy();
  });

  it('should load the current month automatically', () => {

    create();

    expect(
      service.summarize
    ).toHaveBeenCalledTimes(1);

    expect(
      component.form.controls.from.value
    ).toMatch(/^\d{4}-\d{2}-01$/);

    expect(component.dashboard()).not.toBeNull();
  });

  it('should expose eight booking indicators', () => {

    create();

    expect(component.indicators()).toHaveLength(8);
  });

  it('should expose four performance rates', () => {

    create();

    expect(component.rates()).toHaveLength(4);
  });

  it('should render eight indicator cards', () => {

    create();

    expect(

      fixture.nativeElement.querySelectorAll(
        '.indicator-card'
      )

    ).toHaveLength(8);
  });

  it('should not query without a valid session', () => {

    session.set(null);

    create();

    expect(
      service.summarize
    ).not.toHaveBeenCalled();

    expect(component.dashboard()).toBeNull();
  });

  it('should prevent reload without a session', () => {

    session.set(null);

    create();

    component.reload();

    expect(
      service.summarize
    ).not.toHaveBeenCalled();
  });

  it('should load after authentication', () => {

    session.set(null);

    create();

    session.set(initialSession);

    fixture.detectChanges();

    expect(
      service.summarize
    ).toHaveBeenCalledTimes(1);
  });

  it('should clear data immediately after logout', () => {

    create();

    session.set(null);

    expect(component.dashboard()).toBeNull();

    expect(component.indicators()).toHaveLength(0);

    expect(component.rates()).toHaveLength(0);
  });

  it('should reload when the tenant changes', () => {

    create();

    session.set({

      ...initialSession,

      tenantId: '33333333-3333-4333-8333-333333333333'
    });

    expect(component.dashboard()).toBeNull();

    fixture.detectChanges();

    expect(
      service.summarize
    ).toHaveBeenCalledTimes(2);
  });

  it('should reload when the session generation changes', () => {

    create();

    session.set({

      ...initialSession,

      generation: 2
    });

    fixture.detectChanges();

    expect(
      service.summarize
    ).toHaveBeenCalledTimes(2);
  });

  it('should reload when the user changes', () => {

    create();

    session.set({

      ...initialSession,

      userId: '44444444-4444-4444-8444-444444444444'
    });

    fixture.detectChanges();

    expect(
      service.summarize
    ).toHaveBeenCalledTimes(2);
  });

  it('should apply a valid custom period', () => {

    create();

    component.form.setValue({

      from: '2026-11-01',

      to: '2026-11-30'
    });

    component.apply();

    expect(
      service.summarize
    ).toHaveBeenLastCalledWith({

      from: '2026-11-01',

      to: '2026-11-30'
    });
  });

  it('should reject a reversed period', () => {

    create();

    component.form.setValue({

      from: '2026-12-31',

      to: '2026-12-01'
    });

    component.apply();

    expect(
      service.summarize
    ).toHaveBeenCalledTimes(1);

    expect(component.error()).not.toBeNull();

    expect(component.dashboard()).toBeNull();
  });

  it('should reject a period exceeding 366 days', () => {

    create();

    component.form.setValue({

      from: '2025-01-01',

      to: '2026-12-31'
    });

    component.apply();

    expect(
      service.summarize
    ).toHaveBeenCalledTimes(1);

    expect(component.error()).not.toBeNull();
  });

  it('should reload the applied period instead of edited fields', () => {

    create();

    const applied =
      service.summarize.mock.calls[0][0];

    component.form.setValue({

      from: '2026-01-01',

      to: '2026-01-31'
    });

    component.reload();

    expect(
      service.summarize
    ).toHaveBeenLastCalledWith(applied);
  });

  it('should reset the selected period', () => {

    create();

    component.form.setValue({

      from: '2026-01-01',

      to: '2026-01-31'
    });

    component.resetPeriod();

    expect(
      service.summarize
    ).toHaveBeenCalledTimes(2);

    expect(
      component.form.controls.from.value
    ).toMatch(/^\d{4}-\d{2}-01$/);
  });

  it('should prevent concurrent requests', () => {

    const pending =
      new Subject<OperationalDashboard>();

    service.summarize.mockReturnValue(pending);

    create();

    component.apply();

    component.reload();

    component.resetPeriod();

    expect(
      service.summarize
    ).toHaveBeenCalledTimes(1);

    expect(component.loading()).toBe(true);
  });

  it('should discard obsolete tenant responses', () => {

    const pending =
      new Subject<OperationalDashboard>();

    service.summarize.mockReturnValue(pending);

    create();

    const query =
      service.summarize.mock.calls[0][0];

    session.set({

      ...initialSession,

      generation: 2
    });

    pending.next(response(query));

    expect(component.dashboard()).toBeNull();
  });

  it('should cancel obsolete requests after session changes', () => {

    const pending =
      new Subject<OperationalDashboard>();

    service.summarize.mockReturnValueOnce(pending);

    create();

    expect(pending.observed).toBe(true);

    session.set(null);

    fixture.detectChanges();

    expect(pending.observed).toBe(false);

    expect(component.loading()).toBe(false);
  });

  it('should cancel requests on destruction', () => {

    const pending =
      new Subject<OperationalDashboard>();

    service.summarize.mockReturnValue(pending);

    create();

    fixture.destroy();

    expect(pending.observed).toBe(false);
  });

  it('should handle an empty response', () => {

    service.summarize.mockReturnValue(EMPTY);

    create();

    expect(component.error()).not.toBeNull();

    expect(component.loading()).toBe(false);
  });

  it('should handle a forbidden response', () => {

    service.summarize.mockReturnValue(

      throwError(() =>

        new HttpErrorResponse({

          status: 403
        })
      )
    );

    create();

    expect(component.error())
      .toContain('permissão');

    expect(component.dashboard()).toBeNull();
  });

  it('should handle an unavailable service without exposing details', () => {

    service.summarize.mockReturnValue(

      throwError(() =>

        new Error('Sensitive internal error')
      )
    );

    create();

    expect(component.error()).not.toBeNull();

    expect(component.error())
      .not.toContain('Sensitive internal error');

    expect(component.loading()).toBe(false);
  });

  it('should recover after a temporary failure', () => {

    service.summarize.mockReturnValueOnce(

      throwError(() => new Error('Unavailable'))
    );

    create();

    expect(component.error()).not.toBeNull();

    component.apply();

    expect(component.error()).toBeNull();

    expect(component.dashboard()).not.toBeNull();
  });
});
