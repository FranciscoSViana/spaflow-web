import {
    ChangeDetectionStrategy,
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
    FormBuilder
} from '@angular/forms';

import {
    ActivatedRoute,
    Router
} from '@angular/router';

import {
    finalize
} from 'rxjs';

import {
    ProfessionalService
} from '../../services/professional.service';

import {
    ProfessionalRequest
} from '../../requests/professional.request';

import {
    professionalFullNameValidator,
    professionalEmailValidator,
    professionalPhoneValidator
} from '../../validators/professional-form.validator';

import {
    isCatalogUuid
} from '../../../catalog/validators/catalog-response.validator';

import {
    resolveCatalogError
} from '../../../catalog/utils/catalog-error.util';

@Component({
    selector: 'app-professional-form',
    standalone: false,
    templateUrl: './professional-form.component.html',
    styleUrl: './professional-form.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProfessionalFormComponent implements OnInit {

    private readonly formBuilder =
        inject(FormBuilder);

    private readonly route =
        inject(ActivatedRoute);

    private readonly router =
        inject(Router);

    private readonly service =
        inject(ProfessionalService);

    private readonly destroyRef =
        inject(DestroyRef);

    readonly professionalId =
        signal<string | null>(null);

    readonly loading = signal(false);

    readonly saving = signal(false);

    readonly ready = signal(false);

    readonly error = signal('');

    readonly editing = computed(() =>
        this.professionalId() !== null
    );

    readonly form =
        this.formBuilder.nonNullable.group({

            fullName: [
                '',
                professionalFullNameValidator
            ],

            email: [
                '',
                professionalEmailValidator
            ],

            phone: [
                '',
                professionalPhoneValidator
            ],

            biography: ['']
        });

    ngOnInit(): void {

        const id =
            this.route.snapshot.paramMap.get('id');

        if (id === null) {

            this.ready.set(true);

            return;
        }

        if (!isCatalogUuid(id)) {

            this.error.set(
                'Identificador de profissional inválido.'
            );

            return;
        }

        this.professionalId.set(id);

        this.load();
    }

    load(): void {

        const id = this.professionalId();

        if (!id || this.loading() || this.saving()) {
            return;
        }

        this.ready.set(false);

        this.loading.set(true);

        this.error.set('');

        this.service.get(id).pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => this.loading.set(false))

        ).subscribe({

            next: professional => {

                this.form.reset({

                    fullName: professional.fullName,

                    email: professional.email ?? '',

                    phone: professional.phone ?? '',

                    biography: professional.biography ?? ''
                });

                this.ready.set(true);
            },

            error: error => {

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível consultar o profissional.'
                    )
                );
            }
        });
    }

    save(): void {

        if (
            !this.ready()
            || this.loading()
            || this.saving()
        ) {
            return;
        }

        if (this.form.invalid) {

            this.form.markAllAsTouched();

            return;
        }

        const value = this.form.getRawValue();

        const request: ProfessionalRequest = {

            fullName: value.fullName.trim(),

            email: this.optional(value.email),

            phone: this.optional(value.phone),

            biography: this.optional(value.biography)
        };

        const id = this.professionalId();

        this.saving.set(true);

        this.error.set('');

        this.form.disable();

        const operation = id

            ? this.service.update(id, request)

            : this.service.create(request);

        operation.pipe(

            takeUntilDestroyed(this.destroyRef),

            finalize(() => {

                this.saving.set(false);

                this.form.enable();
            })

        ).subscribe({

            next: () => {

                void this.router.navigate([
                    '/admin/professionals'
                ]);
            },

            error: error => {

                this.error.set(
                    resolveCatalogError(
                        error,
                        'Não foi possível salvar o profissional.'
                    )
                );
            }
        });
    }

    cancel(): void {

        if (this.saving()) {
            return;
        }

        void this.router.navigate([
            '/admin/professionals'
        ]);
    }

    private optional(value: string): string | null {

        const normalized = value.trim();

        return normalized.length > 0
            ? normalized
            : null;
    }
}
