import {
  Component,
  DestroyRef,
  inject,
  signal
} from '@angular/core';

import {
  AbstractControl,
  FormBuilder,
  ValidationErrors,
  Validators
} from '@angular/forms';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import { Router } from '@angular/router';

import {
  finalize,
  take
} from 'rxjs';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  CreatePlatformTenantRequest,
  PlatformTenant
} from '../../models/platform-tenant';

import {
  PlatformTenantService
} from '../../services/platform-tenant';

import {
  resolvePlatformHttpError
} from '../../utils/platform-http-error';

function nonBlank(
  control: AbstractControl
): ValidationErrors | null {

  const value = control.value;

  return typeof value === 'string'
    && value.trim().length > 0
    ? null
    : { required: true };
}

function validTimezone(
  control: AbstractControl
): ValidationErrors | null {

  const value = control.value;

  if (
    typeof value !== 'string'
    || !value.trim()
  ) {
    return { timezone: true };
  }

  try {

    new Intl.DateTimeFormat('pt-BR', {
      timeZone: value.trim()
    });

    return null;

  } catch {

    return { timezone: true };
  }
}

@Component({
  selector: 'app-tenant-create',
  standalone: false,
  templateUrl: './tenant-create.html',
  styleUrl: './tenant-create.scss'
})
export class TenantCreate {

  private readonly service =
    inject(PlatformTenantService);

  private readonly router =
    inject(Router);

  private readonly formBuilder =
    inject(FormBuilder);

  private readonly destroyRef =
    inject(DestroyRef);

  private readonly uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  private readonly slugPattern =
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  private slugManuallyEdited = false;

  readonly busy = signal(false);

  readonly error = signal<string | null>(null);

  readonly navigationError =
    signal<string | null>(null);

  readonly uncertainOutcome = signal(false);

  readonly created =
    signal<PlatformTenant | null>(null);

  readonly timezones = [
    {
      value: 'America/Sao_Paulo',
      label: 'Brasília / São Paulo'
    },
    {
      value: 'America/Manaus',
      label: 'Manaus'
    },
    {
      value: 'America/Rio_Branco',
      label: 'Rio Branco'
    },
    {
      value: 'America/Porto_Velho',
      label: 'Porto Velho'
    },
    {
      value: 'America/Cuiaba',
      label: 'Cuiabá'
    },
    {
      value: 'America/Campo_Grande',
      label: 'Campo Grande'
    },
    {
      value: 'America/Recife',
      label: 'Recife'
    },
    {
      value: 'America/Fortaleza',
      label: 'Fortaleza'
    },
    {
      value: 'America/Belem',
      label: 'Belém'
    },
    {
      value: 'America/Bahia',
      label: 'Salvador'
    },
    {
      value: 'America/Noronha',
      label: 'Fernando de Noronha'
    },
    {
      value: 'UTC',
      label: 'UTC'
    }
  ] as const;

  readonly form =
    this.formBuilder.nonNullable.group({

      name: [
        '',
        [
          nonBlank,
          Validators.maxLength(150)
        ]
      ],

      slug: [
        '',
        [
          nonBlank,
          Validators.maxLength(100),
          Validators.pattern(this.slugPattern)
        ]
      ],

      timezone: [
        'America/Sao_Paulo',
        [
          nonBlank,
          Validators.maxLength(60),
          validTimezone
        ]
      ]
    });

  constructor() {

    this.form.controls.name.valueChanges.pipe(

      takeUntilDestroyed(this.destroyRef)

    ).subscribe(name => {

      if (
        this.slugManuallyEdited
        || this.busy()
        || this.created()
        || this.uncertainOutcome()
      ) {
        return;
      }

      this.form.controls.slug.setValue(
        this.generateSlug(name),
        { emitEvent: false }
      );
    });
  }

  markSlugEdited(): void {

    this.slugManuallyEdited = true;
  }

  regenerateSlug(): void {

    if (
      this.busy()
      || this.created()
      || this.uncertainOutcome()
    ) {
      return;
    }

    this.slugManuallyEdited = false;

    this.form.controls.slug.setValue(
      this.generateSlug(
        this.form.controls.name.value
      )
    );
  }

  generateSlug(value: string): string {

    return value

      .normalize('NFD')

      .replace(/\p{M}/gu, '')

      .toLowerCase()

      .replace(/[^a-z0-9]+/g, '-')

      .replace(/^-+|-+$/g, '')

      .slice(0, 100)

      .replace(/-+$/g, '');
  }

  submit(): void {

    if (
      this.busy()
      || this.created()
      || this.uncertainOutcome()
    ) {
      return;
    }

    this.error.set(null);

    this.navigationError.set(null);

    if (this.form.invalid) {

      this.form.markAllAsTouched();

      return;
    }

    const values = this.form.getRawValue();

    const request: CreatePlatformTenantRequest = {

      name: values.name.trim(),

      slug: values.slug.trim(),

      timezone: values.timezone.trim()
    };

    this.busy.set(true);

    this.form.disable({
      emitEvent: false
    });

    this.service.create(request).pipe(

      take(1),

      takeUntilDestroyed(this.destroyRef),

      finalize(() => {

        this.busy.set(false);

        if (
          !this.created()
          && !this.uncertainOutcome()
        ) {

          this.form.enable({
            emitEvent: false
          });
        }
      })

    ).subscribe({

      next: tenant => {

        if (!this.isValidResponse(tenant, request)) {

          this.uncertainOutcome.set(true);

          this.error.set(
            'Não foi possível confirmar os dados do cadastro. '
            + 'Consulte a listagem antes de tentar novamente.'
          );

          return;
        }

        this.created.set(tenant);

        this.openDetails();
      },

      error: error => {

        this.handleError(error);
      }
    });
  }

  openDetails(): void {

    const tenant = this.created();

    if (!tenant) {
      return;
    }

    this.navigationError.set(null);

    void this.router.navigate([

      '/platform/tenants',

      tenant.id

    ], {

      replaceUrl: true

    }).then(navigated => {

      if (!navigated) {

        this.navigationError.set(
          'O estabelecimento foi cadastrado, '
          + 'mas não foi possível abrir seus detalhes.'
        );
      }

    }).catch(() => {

      this.navigationError.set(
        'O estabelecimento foi cadastrado, '
        + 'mas não foi possível abrir seus detalhes.'
      );
    });
  }

  private isValidResponse(
    tenant: PlatformTenant,
    request: CreatePlatformTenantRequest
  ): boolean {

    return !!tenant

      && typeof tenant.id === 'string'

      && this.uuidPattern.test(tenant.id)

      && typeof tenant.name === 'string'

      && tenant.name.trim().length > 0

      && tenant.slug === request.slug

      && typeof tenant.timezone === 'string'

      && tenant.timezone.trim().length > 0;
  }

  private handleError(error: unknown): void {

    if (error instanceof HttpErrorResponse) {

      if (error.status === 409) {

        this.error.set(
          'Já existe um conflito com os dados informados. '
          + 'Verifique o slug e os estabelecimentos cadastrados.'
        );

        return;
      }

      if (
        error.status === 0
        || error.status === 408
        || error.status >= 500
        || (
          error.status >= 200
          && error.status < 300
        )
      ) {

        this.uncertainOutcome.set(true);

        this.error.set(
          'Não foi possível confirmar o resultado do cadastro. '
          + 'O estabelecimento pode ter sido criado. '
          + 'Consulte a listagem antes de tentar novamente.'
        );

        return;
      }
    }

    this.error.set(
      resolvePlatformHttpError(error).message
    );
  }
}
