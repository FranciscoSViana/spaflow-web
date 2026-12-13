import {
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal
} from '@angular/core';

import {
  AbstractControl,
  FormBuilder,
  ValidationErrors,
  Validators
} from '@angular/forms';

import { ActivatedRoute } from '@angular/router';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  Subscription,
  distinctUntilChanged,
  map
} from 'rxjs';

import {
  TenantDomain,
  isTenantUuid,
  normalizeHostname
} from '../../models/platform-tenant-configuration';

import {
  PlatformTenantConfigurationService
} from '../../services/platform-tenant-configuration';

import {
  resolvePlatformHttpError
} from '../../utils/platform-http-error';

@Component({
  selector: 'app-tenant-domains',
  standalone: false,
  templateUrl: './tenant-domains.html',
  styleUrl: './tenant-domains.scss'
})
export class TenantDomains implements OnInit {

  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);

  private readonly service = inject(
    PlatformTenantConfigurationService
  );

  private request?: Subscription;
  private revision = 0;

  readonly tenantId = signal<string | null>(null);
  readonly domains = signal<readonly TenantDomain[]>([]);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly loaded = signal(false);
  readonly success = signal(false);
  readonly uncertain = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    hostname: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(253),
      this.hostnameValidator
    ])
  });

  ngOnInit(): void {

    this.route.paramMap.pipe(
      map(params => params.get('tenantId')),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(id => this.load(id));
  }

  reload(): void {

    if (!this.loading() && !this.saving()) {
      this.load(this.tenantId());
    }
  }

  register(): void {

    if (
      !this.loaded()
      || this.loading()
      || this.saving()
      || this.uncertain()
    ) {
      return;
    }

    this.form.markAllAsTouched();

    const id = this.tenantId();

    const hostname = normalizeHostname(
      this.form.controls.hostname.value
    );

    if (
      !isTenantUuid(id)
      || !hostname
      || this.form.invalid
    ) {
      return;
    }

    this.success.set(false);
    this.error.set(null);

    if (
      this.domains().some(domain =>
        domain.hostname.toLowerCase() === hostname
      )
    ) {
      this.error.set('Este domínio já está cadastrado.');
      return;
    }

    const revision = this.revision;

    this.saving.set(true);
    this.form.disable();

    this.request = this.service.registerDomain(id, hostname).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: domain => {

        if (revision !== this.revision) {
          return;
        }

        this.domains.update(current => [
          ...current.filter(item =>
            item.id !== domain.id
            && item.hostname !== domain.hostname
          ),
          domain
        ]);

        this.form.reset();
        this.form.enable();

        this.saving.set(false);
        this.success.set(true);
      },

      error: error => {

        if (revision !== this.revision) {
          return;
        }

        const failure = resolvePlatformHttpError(error);

        this.saving.set(false);
        this.error.set(failure.message);

        this.uncertain.set(
          failure.retryable
          || !(error instanceof Object)
          || !('status' in error)
        );

        if (!this.uncertain()) {
          this.form.enable();
        }
      }
    });
  }

  private load(id: string | null): void {

    const revision = ++this.revision;

    this.request?.unsubscribe();

    this.tenantId.set(id);
    this.domains.set([]);
    this.loading.set(false);
    this.loaded.set(false);
    this.saving.set(false);
    this.success.set(false);
    this.uncertain.set(false);
    this.error.set(null);

    this.form.reset();
    this.form.disable();

    if (!isTenantUuid(id)) {
      this.error.set('Identificador do estabelecimento inválido.');
      return;
    }

    this.loading.set(true);

    this.request = this.service.listDomains(id).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: domains => {

        if (revision !== this.revision) {
          return;
        }

        this.domains.set(domains);
        this.loading.set(false);
        this.loaded.set(true);
        this.form.enable();
      },

      error: error => {

        if (revision !== this.revision) {
          return;
        }

        this.loading.set(false);
        this.error.set(resolvePlatformHttpError(error).message);
      }
    });
  }

  private hostnameValidator(
    control: AbstractControl
  ): ValidationErrors | null {

    return normalizeHostname(control.value)
      ? null
      : { hostname: true };
  }
}
