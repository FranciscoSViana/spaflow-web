import { formatBusinessRecordNumber } from '../../../../shared/utils/business-record-number.util';

import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  ActivatedRoute
} from '@angular/router';

import {
  Subject,
  catchError,
  distinctUntilChanged,
  finalize,
  map,
  merge,
  of,
  switchMap,
  takeUntil
} from 'rxjs';

import {
  AuthService
} from '../../../../core/auth/services/auth';

import {
  PlatformTenant
} from '../../models/platform-tenant';

import {
  PlatformTenantService
} from '../../services/platform-tenant';

import {
  PlatformHttpError,
  resolvePlatformHttpError
} from '../../utils/platform-http-error';

@Component({
  selector: 'app-tenant-detail',
  standalone: false,
  templateUrl: './tenant-detail.html',
  styleUrl: './tenant-detail.scss'
})
export class TenantDetail implements OnInit {
    readonly formatRecordNumber = formatBusinessRecordNumber;


  private readonly route =
    inject(ActivatedRoute);

  private readonly service =
    inject(PlatformTenantService);

  private readonly auth =
    inject(AuthService);

  private readonly destroyRef =
    inject(DestroyRef);

  private readonly reloadRequests =
    new Subject<string>();

  private readonly cancelProvisioning =
    new Subject<void>();

  private readonly uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  readonly tenantId =
    signal<string | null>(null);

  readonly tenant =
    signal<PlatformTenant | null>(null);

  readonly loading = signal(false);

  readonly error =
    signal<PlatformHttpError | null>(null);

  readonly provisioning = signal(false);

  readonly provisioningConfirmation =
    signal(false);

  readonly provisioningSuccess =
    signal(false);

  readonly provisioningError =
    signal<PlatformHttpError | null>(null);

  readonly canManageAccess = computed(() => {

    const tenant = this.tenant();

    const id = this.tenantId();

    return this.auth.isAuthenticated('PLATFORM')

      && this.auth.hasRole(
        ['PLATFORM_OWNER'],
        'PLATFORM'
      )

      && !this.loading()

      && !this.error()

      && !this.provisioning()

      && !this.provisioningConfirmation()

      && !!tenant

      && !!id

      && this.uuidPattern.test(id)

      && id !== '00000000-0000-0000-0000-000000000000'

      && tenant.id.toLowerCase()
      === id.toLowerCase();
  });

  ngOnInit(): void {

    const routeIds = this.route.paramMap.pipe(

      map(params => params.get('tenantId')),

      distinctUntilChanged()
    );

    merge(
      routeIds,
      this.reloadRequests
    ).pipe(

      switchMap(id => {

        this.cancelProvisioning.next();

        this.resetProvisioning();

        this.tenantId.set(id);

        this.tenant.set(null);

        this.error.set(null);

        this.loading.set(true);

        if (!id || !this.uuidPattern.test(id)) {

          return of({

            tenant: null,

            error: {

              message:
                'Identificador do estabelecimento inválido.',

              retryable: false
            }
          });
        }

        return this.service.findById(id).pipe(

          map(tenant => {

            if (
              !tenant
              || typeof tenant.id !== 'string'
              || tenant.id.toLowerCase()
              !== id.toLowerCase()
            ) {

              return {

                tenant: null,

                error: {

                  message:
                    'Não foi possível validar os dados do estabelecimento.',

                  retryable: false
                }
              };
            }

            return {

              tenant,

              error: null
            };
          }),

          catchError(error => of({

            tenant: null,

            error: resolvePlatformHttpError(error)
          }))
        );
      }),

      takeUntilDestroyed(this.destroyRef)

    ).subscribe(response => {

      this.tenant.set(response.tenant);

      this.error.set(response.error);

      this.loading.set(false);
    });
  }

  reload(): void {

    const id = this.tenantId();

    if (
      this.loading()
      || this.provisioning()
      || !id
      || !this.uuidPattern.test(id)
    ) {
      return;
    }

    this.reloadRequests.next(id);
  }

  requestProvisioning(): void {

    if (!this.canProvision()) {
      return;
    }

    this.provisioningError.set(null);

    this.provisioningConfirmation.set(true);
  }

  cancelProvisioningConfirmation(): void {

    if (this.provisioning()) {
      return;
    }

    this.provisioningConfirmation.set(false);
  }

  provisionAccess(): void {

    if (
      !this.provisioningConfirmation()
      || !this.canProvision()
    ) {
      return;
    }

    const tenant = this.tenant();

    if (!tenant) {
      return;
    }

    const id = tenant.id;

    this.provisioningConfirmation.set(false);

    this.provisioningError.set(null);

    this.provisioningSuccess.set(false);

    this.provisioning.set(true);

    this.service.provisionAccess(id).pipe(

      takeUntil(this.cancelProvisioning),

      takeUntilDestroyed(this.destroyRef),

      finalize(() => {

        this.provisioning.set(false);
      })

    ).subscribe({

      next: () => {

        this.provisioningSuccess.set(true);
      },

      error: error => {

        this.provisioningError.set(
          resolvePlatformHttpError(error)
        );
      }
    });
  }

  statusLabel(status: string): string {

    return status === 'ACTIVE'
      ? 'Ativo'
      : status || 'Não informado';
  }

  private canProvision(): boolean {

    const tenant = this.tenant();

    const id = this.tenantId();

    return !this.loading()

      && !this.error()

      && !this.provisioning()

      && !this.provisioningSuccess()

      && !!tenant

      && !!id

      && this.uuidPattern.test(id)

      && tenant.id.toLowerCase()
      === id.toLowerCase();
  }

  private resetProvisioning(): void {

    this.provisioning.set(false);

    this.provisioningConfirmation.set(false);

    this.provisioningSuccess.set(false);

    this.provisioningError.set(null);
  }
}
