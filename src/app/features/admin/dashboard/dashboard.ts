import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked
} from '@angular/core';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  FormControl,
  FormGroup,
  Validators
} from '@angular/forms';

import {
  Subscription,
  defer,
  take,
  throwIfEmpty,
  timeout
} from 'rxjs';

import {
  TenantSessionService,
  TenantSessionSnapshot
} from '../services/tenant-session.service';

import {
  OperationalDashboard
} from './models/operational-dashboard.model';

import {
  OperationalDashboardQueryRequest
} from './requests/operational-dashboard-query.request';

import {
  OperationalDashboardService
} from './services/operational-dashboard.service';

import {
  isOperationalDashboardQuery
} from './validators/operational-dashboard.validator';

interface DashboardIndicator {

  readonly label: string;

  readonly value: number;

  readonly description: string;
}

interface DashboardRate {

  readonly label: string;

  readonly value: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard {

  private readonly service =
    inject(OperationalDashboardService);

  private readonly sessions =
    inject(TenantSessionService);

  private readonly destroyRef =
    inject(DestroyRef);

  private readonly session =
    signal<TenantSessionSnapshot | null>(null);

  private readonly result =
    signal<OperationalDashboard | null>(null);

  private readonly appliedQuery =
    signal<OperationalDashboardQueryRequest | null>(null);

  private subscription?: Subscription;

  private revision = 0;

  private destroyed = false;

  readonly loading = signal(false);

  readonly error = signal<string | null>(null);

  readonly form = new FormGroup({

    from: new FormControl('', {

      nonNullable: true,

      validators: [Validators.required]
    }),

    to: new FormControl('', {

      nonNullable: true,

      validators: [Validators.required]
    })
  });

  readonly sessionValid = computed(() =>

    this.sessions.isCurrent(
      this.session()
    )
  );

  readonly dashboard = computed(() =>

    this.sessionValid()

      ? this.result()

      : null
  );

  readonly indicators = computed<
    readonly DashboardIndicator[]
  >(() => {

    const dashboard = this.dashboard();

    if (!dashboard) {

      return [];
    }

    const bookings = dashboard.bookings;

    return [

      {
        label: 'Agendamentos',

        value: bookings.total,

        description: 'Total no período selecionado'
      },

      {
        label: 'Aguardando confirmação',

        value: bookings.pendingConfirmation,

        description: 'Solicitações pendentes'
      },

      {
        label: 'Confirmados',

        value: bookings.confirmed,

        description: 'Agendamentos confirmados'
      },

      {
        label: 'Concluídos',

        value: bookings.completed,

        description: 'Atendimentos realizados'
      },

      {
        label: 'Cancelados',

        value: bookings.cancelled,

        description: 'Agendamentos cancelados'
      },

      {
        label: 'Não compareceram',

        value: bookings.noShow,

        description: 'Ausências registradas'
      },

      {
        label: 'Expirados',

        value: bookings.expired,

        description: 'Confirmações expiradas'
      },

      {
        label: 'Próximos atendimentos',

        value: bookings.upcoming,

        description: 'Confirmados com início futuro'
      }
    ];
  });

  readonly rates = computed<
    readonly DashboardRate[]
  >(() => {

    const dashboard = this.dashboard();

    if (!dashboard) {

      return [];
    }

    const bookings = dashboard.bookings;

    return [

      {
        label: 'Taxa de conclusão',

        value: bookings.completionRate
      },

      {
        label: 'Taxa de cancelamento',

        value: bookings.cancellationRate
      },

      {
        label: 'Taxa de não comparecimento',

        value: bookings.noShowRate
      },

      {
        label: 'Taxa de expiração',

        value: bookings.expirationRate
      }
    ];
  });

  constructor() {

    effect(() => {

      const current = this.sessions.capture();

      untracked(() => {

        if (
          this.destroyed
          || this.sameSession(
            this.session(),
            current
          )
        ) {

          return;
        }

        this.invalidate();

        this.session.set(current);

        this.resetForm();

        if (current) {

          this.apply();
        }
      });
    });

    this.destroyRef.onDestroy(() => {

      this.destroyed = true;

      this.invalidate();
    });
  }

  apply(): void {

    if (
      this.destroyed
      || this.loading()
      || !this.sessionValid()
    ) {

      return;
    }

    this.form.markAllAsTouched();

    const query = this.form.getRawValue();

    if (
      this.form.invalid
      || !isOperationalDashboardQuery(query)
    ) {

      this.invalidate();

      this.error.set(
        'Informe um período válido de até 366 dias.'
      );

      return;
    }

    this.appliedQuery.set(
      Object.freeze({
        from: query.from,
        to: query.to
      })
    );

    this.load(query);
  }

  reload(): void {

    const query = this.appliedQuery();

    if (
      !query
      || this.destroyed
      || this.loading()
      || !this.sessionValid()
    ) {

      return;
    }

    this.load(query);
  }

  resetPeriod(): void {

    if (
      this.loading()
      || !this.sessionValid()
    ) {

      return;
    }

    this.resetForm();

    this.apply();
  }

  formatGeneratedAt(
    dashboard: OperationalDashboard
  ): string {

    return new Intl.DateTimeFormat(

      'pt-BR',

      {
        dateStyle: 'short',

        timeStyle: 'short',

        timeZone: dashboard.timezone
      }

    ).format(
      new Date(dashboard.generatedAt)
    );
  }

  private load(
    query: OperationalDashboardQueryRequest
  ): void {

    const session = this.session();

    if (
      !session
      || !this.sessions.isCurrent(session)
    ) {

      return;
    }

    this.subscription?.unsubscribe();

    const revision = ++this.revision;

    this.result.set(null);

    this.error.set(null);

    this.loading.set(true);

    this.subscription = defer(() =>

      this.service.summarize(query)

    ).pipe(

      timeout({
        first: 15_000
      }),

      take(1),

      throwIfEmpty(() =>

        new Error(
          'Empty operational dashboard response.'
        )
      )

    ).subscribe({

      next: dashboard => {

        if (!this.accepts(revision, session)) {

          return;
        }

        this.result.set(dashboard);

        this.loading.set(false);
      },

      error: error => {

        if (!this.accepts(revision, session)) {

          return;
        }

        this.result.set(null);

        this.error.set(
          this.errorMessage(error)
        );

        this.loading.set(false);
      }
    });
  }

  private accepts(
    revision: number,
    session: TenantSessionSnapshot
  ): boolean {

    return !this.destroyed

      && revision === this.revision

      && this.sessions.isCurrent(session);
  }

  private invalidate(): void {

    ++this.revision;

    this.subscription?.unsubscribe();

    this.subscription = undefined;

    this.result.set(null);

    this.appliedQuery.set(null);

    this.loading.set(false);

    this.error.set(null);
  }

  private resetForm(): void {

    const now = new Date();

    const firstDay = new Date(

      now.getFullYear(),

      now.getMonth(),

      1
    );

    const lastDay = new Date(

      now.getFullYear(),

      now.getMonth() + 1,

      0
    );

    this.form.reset({

      from: this.formatLocalDate(firstDay),

      to: this.formatLocalDate(lastDay)
    });
  }

  private formatLocalDate(
    date: Date
  ): string {

    const year = date.getFullYear();

    const month = String(
      date.getMonth() + 1
    ).padStart(2, '0');

    const day = String(
      date.getDate()
    ).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private sameSession(
    first: TenantSessionSnapshot | null,
    second: TenantSessionSnapshot | null
  ): boolean {

    if (!first || !second) {

      return first === second;
    }

    return first.userId === second.userId

      && first.tenantId === second.tenantId

      && first.generation === second.generation;
  }

  private errorMessage(
    error: unknown
  ): string {

    if (error instanceof HttpErrorResponse) {

      switch (error.status) {

        case 400:

          return 'O período informado não foi aceito.';

        case 401:

          return 'Sua sessão não está disponível. Entre novamente.';

        case 403:

          return 'Você não possui permissão para consultar estes indicadores.';

        case 429:

          return 'Muitas solicitações. Aguarde antes de tentar novamente.';
      }
    }

    return 'Não foi possível carregar os indicadores. Tente novamente.';
  }
}
