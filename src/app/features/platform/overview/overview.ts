import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked
} from '@angular/core';

import {
  Observable,
  Subscription,
  catchError,
  defaultIfEmpty,
  defer,
  forkJoin,
  map,
  of,
  take,
  timeout
} from 'rxjs';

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

interface DashboardIndicator {

  readonly value: number | null;

  readonly error: boolean;
}

interface PlatformDashboard {

  readonly tenants: DashboardIndicator;

  readonly users: DashboardIndicator;

  readonly activeSupportGrants: DashboardIndicator;

  readonly totalSupportGrants: DashboardIndicator;

  readonly roles: DashboardIndicator;

  readonly permissions: DashboardIndicator;
}

interface DashboardCard {

  readonly label: string;

  readonly description: string;

  readonly route: string;

  readonly action: string;

  readonly indicator: DashboardIndicator;
}

@Component({
  selector: 'app-overview',
  standalone: false,
  templateUrl: './overview.html',
  styleUrl: './overview.scss'
})
export class Overview implements OnInit {

  private readonly accessQuery =
    inject(AccessQueryService);

  private readonly supportGrants =
    inject(SupportGrantService);

  private readonly tenants =
    inject(PlatformTenantService);

  private readonly sessions =
    inject(PlatformAccessSessionService);

  private readonly destroyRef =
    inject(DestroyRef);

  private readonly session =
    signal<PlatformAccessSessionSnapshot | null>(null);

  private subscription?: Subscription;

  private revision = 0;

  private initialized = false;

  private destroyed = false;

  readonly loading = signal(false);

  readonly dashboard =
    signal<PlatformDashboard | null>(null);

  readonly updatedAt =
    signal<string | null>(null);

  readonly sessionValid = computed(() =>
    this.sessions.isCurrent(this.session())
  );

  readonly hasErrors = computed(() => {

    const data = this.dashboard();

    return data !== null
      && Object.values(data).some(
        indicator => indicator.error
      );
  });

  readonly cards = computed<readonly DashboardCard[]>(() => {

    const data = this.dashboard();

    if (!data || !this.sessionValid()) {
      return [];
    }

    return [
      {
        label: 'Estabelecimentos',
        description: 'Total de estabelecimentos cadastrados',
        route: '/platform/tenants',
        action: 'Gerenciar estabelecimentos',
        indicator: data.tenants
      },
      {
        label: 'Usuários globais',
        description: 'Usuários da plataforma',
        route: '/platform/access/users',
        action: 'Gerenciar usuários',
        indicator: data.users
      },
      {
        label: 'Concessões de suporte ativas',
        description: 'Acessos temporários ativos',
        route: '/platform/access/support-grants',
        action: 'Gerenciar concessões',
        indicator: data.activeSupportGrants
      },
      {
        label: 'Histórico de concessões',
        description: 'Total de concessões registradas',
        route: '/platform/access/support-grants',
        action: 'Consultar histórico',
        indicator: data.totalSupportGrants
      },
      {
        label: 'Papéis globais',
        description: 'Papéis retornados pelo catálogo',
        route: '/platform/access/roles',
        action: 'Consultar papéis',
        indicator: data.roles
      },
      {
        label: 'Permissões globais',
        description: 'Permissões retornadas pelo catálogo',
        route: '/platform/access/permissions',
        action: 'Consultar permissões',
        indicator: data.permissions
      }
    ];
  });

  constructor() {

    effect(() => {

      const current = this.sessions.capture();

      untracked(() => {

        if (this.destroyed) {
          return;
        }

        if (
          this.sameSession(
            this.session(),
            current
          )
        ) {
          return;
        }

        this.invalidate();

        this.session.set(current);

        if (this.initialized && current) {
          this.load();
        }
      });
    });

    this.destroyRef.onDestroy(() => {

      this.destroyed = true;

      this.invalidate();
    });
  }

  ngOnInit(): void {

    if (this.initialized) {
      return;
    }

    this.initialized = true;

    this.session.set(
      this.sessions.capture()
    );

    this.load();
  }

  reload(): void {

    if (
      this.destroyed
      || this.loading()
      || !this.sessionValid()
    ) {
      return;
    }

    this.load();
  }

  private load(): void {

    const session = this.session();

    if (
      this.destroyed
      || !session
      || !this.sessions.isCurrent(session)
    ) {
      return;
    }

    this.subscription?.unsubscribe();

    const revision = ++this.revision;

    this.loading.set(true);

    this.dashboard.set(null);

    this.updatedAt.set(null);

    const context = this.sessions.context;

    const pagination = {
      page: 0,
      size: 10
    };

    this.subscription = forkJoin({

      tenants: this.readIndicator(() =>
        this.tenants.list(pagination).pipe(
          map(response => response.totalElements)
        )
      ),

      users: this.readIndicator(() =>
        this.accessQuery
          .findPlatformUsers(context, pagination)
          .pipe(
            map(response => response.totalElements)
          )
      ),

      activeSupportGrants: this.readIndicator(() =>
        this.supportGrants
          .findAll(context, {
            ...pagination,
            status: 'ACTIVE'
          })
          .pipe(
            map(response => response.totalElements)
          )
      ),

      totalSupportGrants: this.readIndicator(() =>
        this.supportGrants
          .findAll(context, pagination)
          .pipe(
            map(response => response.totalElements)
          )
      ),

      roles: this.readIndicator(() =>
        this.accessQuery
          .findPlatformRoles(context)
          .pipe(
            map(response => response.length)
          )
      ),

      permissions: this.readIndicator(() =>
        this.accessQuery
          .findPlatformPermissions(context)
          .pipe(
            map(response => response.length)
          )
      )

    }).pipe(

      take(1)

    ).subscribe({

      next: data => {

        if (!this.isCurrent(revision, session)) {
          return;
        }

        this.dashboard.set(
          Object.freeze(data)
        );

        this.updatedAt.set(
          new Date().toISOString()
        );

        this.loading.set(false);
      },

      error: () => {

        if (!this.isCurrent(revision, session)) {
          return;
        }

        this.dashboard.set({

          tenants: this.unavailable(),

          users: this.unavailable(),

          activeSupportGrants: this.unavailable(),

          totalSupportGrants: this.unavailable(),

          roles: this.unavailable(),

          permissions: this.unavailable()
        });

        this.loading.set(false);
      }
    });
  }

  private readIndicator(
    request: () => Observable<number>
  ): Observable<DashboardIndicator> {

    return defer(request).pipe(

      timeout({
        first: 15000
      }),

      take(1),

      map(value => this.indicator(value)),

      defaultIfEmpty(
        this.unavailable()
      ),

      catchError(() =>
        of(this.unavailable())
      )
    );
  }

  private indicator(value: number): DashboardIndicator {

    if (
      !Number.isSafeInteger(value)
      || value < 0
    ) {
      return this.unavailable();
    }

    return Object.freeze({
      value,
      error: false
    });
  }

  private unavailable(): DashboardIndicator {

    return Object.freeze({
      value: null,
      error: true
    });
  }

  private isCurrent(
    revision: number,
    session: PlatformAccessSessionSnapshot
  ): boolean {

    return !this.destroyed

      && revision === this.revision

      && this.sessions.isCurrent(session);
  }

  private sameSession(
    first: PlatformAccessSessionSnapshot | null,
    second: PlatformAccessSessionSnapshot | null
  ): boolean {

    if (!first || !second) {
      return first === second;
    }

    return first.userId === second.userId

      && first.generation === second.generation;
  }

  private invalidate(): void {

    ++this.revision;

    this.subscription?.unsubscribe();

    this.subscription = undefined;

    this.dashboard.set(null);

    this.updatedAt.set(null);

    this.loading.set(false);
  }
}
