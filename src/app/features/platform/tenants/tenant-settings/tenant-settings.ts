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
  distinctUntilChanged,
  map,
  Subscription
} from 'rxjs';

import {
  PaymentPolicy,
  TenantSettingsRequest,
  TenantSettingsResponse,
  isSettingsRequest,
  isTenantUuid
} from '../../models/platform-tenant-configuration';

import {
  PlatformTenantConfigurationService
} from '../../services/platform-tenant-configuration';

import {
  resolvePlatformHttpError
} from '../../utils/platform-http-error';

@Component({
  selector: 'app-tenant-settings',
  standalone: false,
  templateUrl: './tenant-settings.html',
  styleUrl: './tenant-settings.scss'
})
export class TenantSettings implements OnInit {

  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(
    PlatformTenantConfigurationService
  );
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);

  private request?: Subscription;
  private revision = 0;

  readonly tenantId = signal<string | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal(false);
  readonly uncertain = signal(false);

  readonly form = this.fb.group({
    publicName: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(150),
      Validators.pattern(/\S/)
    ]),

    logoUrl: this.fb.nonNullable.control('', [
      Validators.maxLength(2048),
      this.logoValidator
    ]),

    primaryColor: this.fb.nonNullable.control('', [
      Validators.pattern(/^#[0-9a-f]{6}$/i)
    ]),

    secondaryColor: this.fb.nonNullable.control('', [
      Validators.pattern(/^#[0-9a-f]{6}$/i)
    ]),

    whatsappPhone: this.fb.nonNullable.control('', [
      Validators.maxLength(20)
    ]),

    contactEmail: this.fb.nonNullable.control('', [
      Validators.email,
      Validators.maxLength(254)
    ]),

    paymentPolicy: this.fb.nonNullable.control<PaymentPolicy>(
      'NONE',
      Validators.required
    ),

    pendingTtlMinutes: this.fb.control<number | null>(
      30,
      [
        Validators.required,
        Validators.min(5),
        Validators.max(1440),
        this.integerValidator
      ]
    )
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

    if (!isTenantUuid(id) || this.form.invalid) {
      return;
    }

    const raw = this.form.getRawValue();

    const optional = (value: string): string | null =>
      value.trim() || null;

    const body: TenantSettingsRequest = {
      publicName: raw.publicName.trim(),
      logoUrl: optional(raw.logoUrl),
      primaryColor: optional(raw.primaryColor),
      secondaryColor: optional(raw.secondaryColor),
      whatsappPhone: optional(raw.whatsappPhone),
      contactEmail: optional(raw.contactEmail),
      paymentPolicy: raw.paymentPolicy,
      pendingTtlMinutes: raw.pendingTtlMinutes!
    };

    if (!isSettingsRequest(body)) {
      this.error.set('Revise os dados das configurações.');
      return;
    }

    const revision = this.revision;

    this.saving.set(true);
    this.success.set(false);
    this.error.set(null);
    this.form.disable();

    this.request = this.service.updateSettings(id, body).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: response => {

        if (revision !== this.revision) {
          return;
        }

        this.apply(response);
        this.saving.set(false);
        this.success.set(true);
        this.form.enable();
      },

      error: error => {

        if (revision !== this.revision) {
          return;
        }

        const failure = resolvePlatformHttpError(error);

        this.saving.set(false);
        this.error.set(failure.message);

        this.uncertain.set(
          failure.retryable || !(error instanceof Object)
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
    this.loaded.set(false);
    this.loading.set(false);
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

    this.request = this.service.getSettings(id).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: response => {

        if (revision !== this.revision) {
          return;
        }

        this.apply(response);
        this.loaded.set(true);
        this.loading.set(false);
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

  private apply(response: TenantSettingsResponse): void {

    this.form.reset({
      publicName: response.publicName,
      logoUrl: response.logoUrl ?? '',
      primaryColor: response.primaryColor ?? '',
      secondaryColor: response.secondaryColor ?? '',
      whatsappPhone: response.whatsappPhone ?? '',
      contactEmail: response.contactEmail ?? '',
      paymentPolicy: response.paymentPolicy,
      pendingTtlMinutes: response.pendingTtlMinutes
    });
  }

  private integerValidator(
    control: AbstractControl
  ): ValidationErrors | null {

    return Number.isSafeInteger(control.value)
      ? null
      : { integer: true };
  }

  private logoValidator(
    control: AbstractControl
  ): ValidationErrors | null {

    const value = String(control.value ?? '').trim();

    if (!value) {
      return null;
    }

    try {
      const url = new URL(value);

      return url.protocol === 'https:'
        && !url.username
        && !url.password
        ? null
        : { secureUrl: true };

    } catch {
      return { secureUrl: true };
    }
  }
}
