import {
    Component,
    DestroyRef,
    OnInit,
    inject,
    isDevMode,
    signal
} from '@angular/core';

import {
    FormBuilder,
    Validators
} from '@angular/forms';

import {
    ActivatedRoute
} from '@angular/router';

import {
    Location
} from '@angular/common';

import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    finalize
} from 'rxjs';

import {
    ESTABLISHMENT_SEGMENTS,
    EstablishmentSegment
} from '../../../website/models/website.model';

import {
    TenantRegistrationRequest
} from '../../models/tenant-registration.model';

import {
    TenantRegistrationService
} from '../../services/tenant-registration.service';

import {
    REGISTRATION_TERMS
} from '../../config/registration-terms.config';

type RegistrationMode =
    | 'REGISTER'
    | 'VERIFY'
    | 'RESEND'
    | 'ACTIVATE';

@Component({
    selector: 'app-registration',
    standalone: false,
    templateUrl: './registration.component.html',
    styleUrl: './registration.component.scss'
})
export class RegistrationComponent implements OnInit {

    private readonly fb = inject(FormBuilder).nonNullable;

    private readonly service = inject(TenantRegistrationService);

    private readonly route = inject(ActivatedRoute);

    private readonly location = inject(Location);

    private readonly destroyRef = inject(DestroyRef);

    readonly mode =
        this.route.snapshot.data['mode'] as RegistrationMode;

    readonly segments = ESTABLISHMENT_SEGMENTS;

    readonly terms = REGISTRATION_TERMS;

    readonly localHomologation =
        isDevMode()
        && ['localhost', '127.0.0.1', '[::1]']
            .includes(window.location.hostname);

    readonly hasPublishedTerms =
        !!this.terms.termsUrl
        && !!this.terms.privacyUrl;

    readonly registrationAvailable =
        this.hasPublishedTerms || this.localHomologation;

    readonly loading = signal(false);

    readonly completed = signal(false);

    readonly errorMessage = signal('');

    readonly successMessage = signal('');

    readonly registrationId = signal('');

    readonly hasToken = signal(false);

    private token = '';

    private idempotencyKey = '';

    private previousPayload = '';

    readonly registrationForm = this.fb.group({

        establishmentName: [
            '',
            [Validators.required, Validators.maxLength(150)]
        ],

        requestedSlug: [
            '',
            [
                Validators.required,
                Validators.maxLength(100),
                Validators.pattern('^[a-z0-9]+(-[a-z0-9]+)*$')
            ]
        ],

        segment: this.fb.control<EstablishmentSegment>('SPA'),

        ownerFullName: [
            '',
            [Validators.required, Validators.maxLength(150)]
        ],

        ownerEmail: [
            '',
            [
                Validators.required,
                Validators.email,
                Validators.maxLength(254)
            ]
        ],

        phone: [
            '',
            [
                Validators.required,
                Validators.maxLength(20),
                Validators.pattern('^\\+?[0-9()\\s-]{8,20}$')
            ]
        ],

        commercialPhone: [
            '',
            [
                Validators.maxLength(20),
                Validators.pattern('^\\+?[0-9()\\s-]{8,20}$')
            ]
        ],

        city: ['', Validators.maxLength(100)],

        state: ['', Validators.pattern('^[A-Z]{2}$')],

        description: ['', Validators.maxLength(1000)],

        termsAccepted: [
            false,
            Validators.requiredTrue
        ]
    });

    readonly resendForm = this.fb.group({

        registrationId: [
            '',
            [
                Validators.required,
                Validators.pattern(
                    '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-'
                    + '[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-'
                    + '[0-9a-fA-F]{12}$'
                )
            ]
        ],

        ownerEmail: [
            '',
            [Validators.required, Validators.email]
        ]
    });

    readonly activationForm = this.fb.group({

        password: [
            '',
            [
                Validators.required,
                Validators.maxLength(72)
            ]
        ],

        confirmPassword: [
            '',
            Validators.required
        ]
    });

    ngOnInit(): void {

        if (
            this.mode !== 'VERIFY'
            && this.mode !== 'ACTIVATE'
        ) {
            return;
        }

        const fragment =
            this.route.snapshot.fragment ?? '';

        const parameters =
            new URLSearchParams(fragment);

        this.token = parameters.get('token') ?? '';

        const registrationId =
            parameters.get('registrationId') ?? '';

        this.registrationId.set(registrationId);

        this.hasToken.set(
            !!this.token
            && this.token.length <= 512
            && (
                this.mode === 'VERIFY'
                || this.validUuid(registrationId)
            )
        );

        // Retira o material sensível do endereço visível.
        if (fragment) {

            this.location.replaceState(
                this.mode === 'VERIFY'
                    ? '/cadastro/confirmacao'
                    : '/cadastro/ativacao'
            );
        }
    }

    generateSlug(): void {

        const name =
            this.registrationForm.controls.establishmentName.value;

        const slug = name
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 100)
            .replace(/-$/, '');

        this.registrationForm.controls.requestedSlug
            .setValue(slug);
    }

    register(): void {

        if (
            this.loading()
            || this.completed()
            || !this.registrationAvailable
        ) {
            return;
        }

        this.registrationForm.markAllAsTouched();

        if (this.registrationForm.invalid) {

            this.errorMessage.set(
                'Confira os campos obrigatórios.'
            );

            return;
        }

        const data = this.registrationForm.getRawValue();

        const request: TenantRegistrationRequest = {

            establishmentName: data.establishmentName.trim(),

            requestedSlug: data.requestedSlug.trim(),

            segment: data.segment,

            ownerFullName: data.ownerFullName.trim(),

            ownerEmail: data.ownerEmail.trim().toLowerCase(),

            phone: data.phone.trim(),

            commercialPhone: this.optional(data.commercialPhone),

            postalCode: null,

            city: this.optional(data.city),

            state: this.optional(data.state),

            addressLine: null,

            addressNumber: null,

            addressComplement: null,

            neighborhood: null,

            description: this.optional(data.description),

            websiteUrl: null,

            instagramUrl: null,

            timezone: 'America/Sao_Paulo',

            termsVersion: this.terms.version,

            termsAccepted: data.termsAccepted
        };

        if (
            !request.establishmentName
            || !request.ownerFullName
            || !request.phone
        ) {
            this.errorMessage.set(
                'Preencha os dados obrigatórios corretamente.'
            );
            return;
        }

        const payload = JSON.stringify(request);

        if (
            !this.idempotencyKey
            || this.previousPayload !== payload
        ) {
            this.idempotencyKey = crypto.randomUUID();
            this.previousPayload = payload;
        }

        this.begin();

        this.service.register(request, this.idempotencyKey)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.loading.set(false))
            )
            .subscribe({

                next: response => {

                    this.registrationId.set(
                        response.registrationId
                    );

                    this.idempotencyKey = '';
                    this.previousPayload = '';

                    this.finish(
                        'Solicitação recebida. Confira seu e-mail.'
                    );
                },

                error: error => this.handleError(error)
            });
    }

    verifyEmail(): void {

        if (
            this.loading()
            || this.completed()
            || !this.hasToken()
        ) {
            return;
        }

        this.begin();

        this.service.verifyEmail({
            token: this.token
        })
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.loading.set(false))
            )
            .subscribe({

                next: () => {

                    this.clearToken();

                    this.finish(
                        'E-mail confirmado. Sua solicitação segue para análise.'
                    );
                },

                error: error => this.handleError(error)
            });
    }

    resendVerification(): void {

        if (this.loading() || this.completed()) {
            return;
        }

        this.resendForm.markAllAsTouched();

        if (this.resendForm.invalid) {
            this.errorMessage.set('Confira os dados informados.');
            return;
        }

        const data = this.resendForm.getRawValue();

        this.begin();

        this.service.resendVerification({

            registrationId: data.registrationId.trim(),

            ownerEmail: data.ownerEmail.trim().toLowerCase()
        })
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.loading.set(false))
            )
            .subscribe({

                next: () => this.finish(
                    'Se a solicitação estiver elegível, uma nova mensagem será enviada.'
                ),

                error: error => this.handleError(error)
            });
    }

    activateOwner(): void {

        if (
            this.loading()
            || this.completed()
            || !this.hasToken()
        ) {
            return;
        }

        this.activationForm.markAllAsTouched();

        const data = this.activationForm.getRawValue();

        if (
            this.activationForm.invalid
            || data.password !== data.confirmPassword
            || new TextEncoder().encode(data.password).length > 72
        ) {
            this.errorMessage.set(
                'Confira as senhas e os limites permitidos.'
            );
            return;
        }

        this.begin();

        this.service.activateOwner({

            registrationId: this.registrationId(),

            token: this.token,

            password: data.password
        })
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.loading.set(false))
            )
            .subscribe({

                next: () => {

                    this.activationForm.reset();

                    this.clearToken();

                    this.finish(
                        'Conta ativada. Você já pode acessar seu estabelecimento.'
                    );
                },

                error: error => {

                    this.activationForm.reset();

                    this.handleError(error);
                }
            });
    }

    private begin(): void {

        this.errorMessage.set('');

        this.loading.set(true);
    }

    private finish(message: string): void {

        this.completed.set(true);

        this.successMessage.set(message);
    }

    private clearToken(): void {

        this.token = '';

        this.hasToken.set(false);
    }

    private optional(value: string): string | null {

        return value.trim() || null;
    }

    private validUuid(value: string): boolean {

        return /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/
            .test(value);
    }

    private handleError(error: HttpErrorResponse): void {

        switch (error.status) {

            case 400:
            case 422:

                this.errorMessage.set(
                    'Os dados ou o link informado não são válidos.'
                );
                break;

            case 409:

                this.errorMessage.set(
                    'Não foi possível concluir a operação devido ao estado atual da solicitação.'
                );
                break;

            case 429:

                this.errorMessage.set(
                    'Muitas tentativas. Aguarde antes de tentar novamente.'
                );
                break;

            default:

                this.errorMessage.set(
                    'Não foi possível concluir a operação. Tente novamente.'
                );
        }
    }
}
