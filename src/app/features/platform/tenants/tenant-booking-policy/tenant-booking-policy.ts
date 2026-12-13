import {
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal
} from '@angular/core';

import {
  FormControl,
  FormGroup,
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
  BOOKING_POLICY_FIELDS,
  TenantBookingPolicy as BookingPolicy,
  isBookingPolicy,
  isTenantUuid
} from '../../models/platform-tenant-configuration';

import {
  PlatformTenantConfigurationService
} from '../../services/platform-tenant-configuration';

import {
  resolvePlatformHttpError
} from '../../utils/platform-http-error';

type PolicyControls = {
  [K in keyof BookingPolicy]: FormControl<number | null>;
};

@Component({
  selector: 'app-tenant-booking-policy',
  standalone: false,
  templateUrl: './tenant-booking-policy.html',
  styleUrl: './tenant-booking-policy.scss'
})
export class TenantBookingPolicy implements OnInit {

  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private readonly service = inject(
    PlatformTenantConfigurationService
  );

  private request?: Subscription;
  private revision = 0;

  readonly fields = BOOKING_POLICY_FIELDS;

  readonly tenantId = signal<string | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly loaded = signal(false);
  readonly success = signal(false);
  readonly uncertain = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = new FormGroup<PolicyControls>(
    Object.fromEntries(
      this.fields.map(field => [
        field.key,
        new FormControl<number | null>(null, [
          Validators.required,
          Validators.min(field.min),
          Validators.max(field.max),
          control => Number.isSafeInteger(control.value)
            ? null
            : { integer: true }
        ])
      ])
    ) as PolicyControls
  );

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

  save(): void {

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
    const body = this.form.getRawValue();

    if (
      !isTenantUuid(id)
      || this.form.invalid
      || !isBookingPolicy(body)
    ) {
      return;
    }

    const revision = this.revision;

    this.saving.set(true);
    this.success.set(false);
    this.error.set(null);
    this.form.disable();

    this.request = this.service.updateBookingPolicy(id, body).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: response => {

        if (revision !== this.revision) {
          return;
        }

        this.form.reset(response);
        this.form.enable();
        this.saving.set(false);
        this.success.set(true);
      },

      error: error => {

        if (revision !== this.revision) {
          return;
        }

        const failure = resolvePlatformHttpError(error);

        this.error.set(failure.message);
        this.saving.set(false);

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

    this.request = this.service.getBookingPolicy(id).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: response => {

        if (revision !== this.revision) {
          return;
        }

        this.form.reset(response);
        this.form.enable();
        this.loaded.set(true);
        this.loading.set(false);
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
}
