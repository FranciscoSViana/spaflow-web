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
    finalize,
    of,
    Subscription,
    switchMap,
    timer
} from 'rxjs';

import {
    RegistrationAddress,
    RegistrationApplicant,
    RegistrationApplicantType
} from '../../models/registration-lookup.model';

import {
    RegistrationLookupService
} from '../../services/registration-lookup.service';

import {
    normalizeRegistrationCep,
    normalizeRegistrationCnpj,
    normalizeRegistrationPhone,
    registrationCepValidator,
    registrationCnpjValidator,
    registrationPhoneValidator,
    requiredTrimmedValidator
} from '../../validators/registration-lookup.validator';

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

    private readonly lookupService = inject(RegistrationLookupService);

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

    private readonly registrationStatus = signal<{
        open: boolean;
        termsVersion: string;
    } | null>(null);

    readonly registrationStatusLoading = signal(false);

    readonly registrationStatusFailed = signal(false);

    get registrationAvailable(): boolean {

        const status = this.registrationStatus();

        return status?.open === true
            && status.termsVersion === this.terms.version
            && (this.hasPublishedTerms || this.localHomologation);
    }

    readonly loading = signal(false);

    readonly completed = signal(false);

    readonly errorMessage = signal('');

    readonly successMessage = signal('');

    readonly registrationId = signal('');

    readonly hasToken = signal(false);

    readonly isLegalEntity = signal(false);

    readonly cepLoading = signal(false);

    readonly companyLoading = signal(false);

    readonly cepMessage = signal('');

    readonly companyMessage = signal('');

    readonly companyStatus = signal<string | null>(null);

    readonly companyAddress = signal<RegistrationAddress | null>(null);

    private cepSubscription?: Subscription;

    private companySubscription?: Subscription;

    private companyDocument: string | null = null;

    private token = '';

    private idempotencyKey = '';

    private previousPayload = '';

    readonly registrationForm = this.fb.group({

        applicantType: this.fb.control<RegistrationApplicantType | ''>(
            '',
            Validators.required
        ),

        cnpj: [
            '',
            [
                Validators.maxLength(18),
                registrationCnpjValidator
            ]
        ],

        legalName: ['', Validators.maxLength(250)],

        tradeName: ['', Validators.maxLength(250)],

        cnaeCode: ['', Validators.pattern(/^[0-9]{7}$/)],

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
                registrationPhoneValidator
            ]
        ],

        commercialPhone: [
            '',
            [
                Validators.maxLength(20),
                registrationPhoneValidator
            ]
        ],

        postalCode: [
            '',
            [
                Validators.maxLength(9),
                registrationCepValidator
            ]
        ],

        addressLine: ['', Validators.maxLength(250)],

        addressNumber: ['', Validators.maxLength(30)],

        addressComplement: ['', Validators.maxLength(150)],

        neighborhood: ['', Validators.maxLength(100)],

        city: [
            '',
            [
                requiredTrimmedValidator,
                Validators.maxLength(100)
            ]
        ],

        state: [
            '',
            [
                Validators.required,
                Validators.pattern(
                    /^(?:AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/i
                )
            ]
        ],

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

        if (this.mode === 'REGISTER') {

            this.loadRegistrationAvailability();
        }

        if (this.mode === 'REGISTER') {

            this.configureRegistrationLookups();

            return;
        }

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

    private configureRegistrationLookups(): void {

        const controls = this.registrationForm.controls;

        this.updateApplicantType(
            controls.applicantType.value
        );

        controls.applicantType.valueChanges
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(type => this.updateApplicantType(type));

        controls.postalCode.valueChanges
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(value => this.startCepLookup(value, 350));

        controls.cnpj.valueChanges
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(value => this.onCompanyDocumentChange(value));
    }

    private updateApplicantType(
        type: RegistrationApplicantType | ''
    ): void {

        const controls = this.registrationForm.controls;

        const isCompany = type === 'LEGAL_ENTITY';

        this.isLegalEntity.set(isCompany);

        controls.cnpj.setValidators(
            isCompany
                ? [
                    Validators.required,
                    Validators.maxLength(18),
                    registrationCnpjValidator
                ]
                : [
                    Validators.maxLength(18),
                    registrationCnpjValidator
                ]
        );

        controls.legalName.setValidators(
            isCompany
                ? [
                    requiredTrimmedValidator,
                    Validators.maxLength(250)
                ]
                : [Validators.maxLength(250)]
        );

        if (!isCompany) {

            this.companySubscription?.unsubscribe();

            this.companyDocument = null;

            this.companyLoading.set(false);

            this.companyMessage.set('');

            this.companyStatus.set(null);

            this.companyAddress.set(null);

            this.registrationForm.patchValue(
                {
                    cnpj: '',
                    legalName: '',
                    tradeName: '',
                    cnaeCode: ''
                },
                { emitEvent: false }
            );
        }

        controls.cnpj.updateValueAndValidity({
            emitEvent: false
        });

        controls.legalName.updateValueAndValidity({
            emitEvent: false
        });
    }

    private canLookup(): boolean {

        return this.mode === 'REGISTER'

            && this.registrationAvailable

            && !this.loading()

            && !this.completed();
    }

    lookupCep(): void {

        this.startCepLookup(
            this.registrationForm.controls.postalCode.value,
            0
        );
    }

    private startCepLookup(
        value: string,
        delayMs: number
    ): void {

        this.cepSubscription?.unsubscribe();

        this.cepLoading.set(false);

        this.cepMessage.set('');

        if (!this.canLookup()) {

            return;
        }

        const cep = normalizeRegistrationCep(value);

        if (!cep) {

            if (delayMs === 0) {

                this.cepMessage.set('Informe um CEP válido.');
            }

            return;
        }

        const before = this.registrationForm.getRawValue();

        this.cepLoading.set(true);

        const start = delayMs > 0
            ? timer(delayMs)
            : of(0);

        this.cepSubscription = start
            .pipe(
                switchMap(() => this.lookupService.findAddress(cep)),
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.cepLoading.set(false))
            )
            .subscribe({

                next: address => {

                    const controls = this.registrationForm.controls;

                    if (
                        normalizeRegistrationCep(
                            controls.postalCode.value
                        ) !== cep

                        || normalizeRegistrationCep(
                            address.postalCode ?? ''
                        ) !== cep
                    ) {

                        return;
                    }

                    const fields = [
                        'addressLine',
                        'neighborhood',
                        'city',
                        'state'
                    ] as const;

                    for (const field of fields) {

                        if (controls[field].value === before[field]) {

                            controls[field].setValue(
                                address[field] ?? '',
                                { emitEvent: false }
                            );
                        }
                    }

                    this.cepMessage.set(
                        'Endereço localizado. Confira os dados e informe o número.'
                    );
                },

                error: error => this.cepMessage.set(
                    this.lookupErrorMessage(error)
                )
            });
    }

    private onCompanyDocumentChange(
        value: string
    ): void {

        const cnpj = normalizeRegistrationCnpj(value);

        if (cnpj === this.companyDocument) {

            return;
        }

        this.companySubscription?.unsubscribe();

        this.companyLoading.set(false);

        this.companyMessage.set('');

        this.companyStatus.set(null);

        this.companyAddress.set(null);

        if (this.companyDocument !== null) {

            this.registrationForm.patchValue(
                {
                    legalName: '',
                    tradeName: '',
                    cnaeCode: ''
                },
                { emitEvent: false }
            );
        }

        this.companyDocument = cnpj;

        if (
            cnpj
            && this.isLegalEntity()
            && this.canLookup()
        ) {

            this.startCompanyLookup(cnpj, 350);
        }
    }

    lookupCompany(): void {

        if (!this.isLegalEntity() || !this.canLookup()) {

            return;
        }

        const cnpj = normalizeRegistrationCnpj(
            this.registrationForm.controls.cnpj.value
        );

        if (!cnpj) {

            this.companyMessage.set('Informe um CNPJ válido.');

            return;
        }

        this.companyDocument = cnpj;

        this.startCompanyLookup(cnpj, 0);
    }

    private startCompanyLookup(
        cnpj: string,
        delayMs: number
    ): void {

        this.companySubscription?.unsubscribe();

        this.companyLoading.set(true);

        this.companyMessage.set('');

        this.companyStatus.set(null);

        this.companyAddress.set(null);

        const start = delayMs > 0
            ? timer(delayMs)
            : of(0);

        this.companySubscription = start
            .pipe(
                switchMap(() => this.lookupService.findCompany(cnpj)),
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.companyLoading.set(false))
            )
            .subscribe({

                next: company => {

                    const controls = this.registrationForm.controls;

                    if (
                        !this.isLegalEntity()

                        || normalizeRegistrationCnpj(
                            controls.cnpj.value
                        ) !== cnpj

                        || normalizeRegistrationCnpj(
                            company.cnpj
                        ) !== cnpj
                    ) {

                        return;
                    }

                    const fields = [
                        'legalName',
                        'tradeName',
                        'cnaeCode'
                    ] as const;

                    for (const field of fields) {

                        if (!controls[field].value.trim()) {

                            controls[field].setValue(
                                company[field] ?? '',
                                { emitEvent: false }
                            );
                        }
                    }

                    const suggestedName =
                        company.tradeName?.trim()
                        || company.legalName.trim();

                    if (
                        !controls.establishmentName.value.trim()

                        && suggestedName.length > 0

                        && suggestedName.length <= 150
                    ) {

                        controls.establishmentName.setValue(
                            suggestedName,
                            { emitEvent: false }
                        );

                        if (!controls.requestedSlug.value.trim()) {

                            this.generateSlug();
                        }
                    }

                    this.companyAddress.set(
                        company.registeredAddress
                    );

                    this.companyStatus.set(
                        company.cadastralStatus
                    );

                    this.companyMessage.set(
                        'Empresa localizada. Revise as informações antes de enviar.'
                    );
                },

                error: error => this.companyMessage.set(
                    this.lookupErrorMessage(error)
                )
            });
    }

    useCompanyAddress(): void {

        const address = this.companyAddress();

        if (
            !address
            || !this.isLegalEntity()
            || !this.canLookup()
        ) {

            return;
        }

        this.cepSubscription?.unsubscribe();

        this.cepLoading.set(false);

        this.registrationForm.patchValue(
            {
                postalCode: normalizeRegistrationCep(
                    address.postalCode ?? ''
                ) ?? '',

                addressLine: address.addressLine ?? '',

                addressNumber: address.addressNumber ?? '',

                addressComplement: address.addressComplement ?? '',

                neighborhood: address.neighborhood ?? '',

                city: address.city ?? '',

                state: address.state?.toUpperCase() ?? ''
            },
            { emitEvent: false }
        );

        this.cepMessage.set(
            'Endereço cadastral aplicado. Confirme se é o local de atendimento.'
        );
    }

    private lookupErrorMessage(error: unknown): string {

        const status = error instanceof HttpErrorResponse
            ? error.status
            : 0;

        switch (status) {

            case 400:

                return 'Documento inválido. Confira o valor informado.';

            case 404:

                return 'Dados não encontrados. Você pode preenchê-los manualmente.';

            case 429:

                return 'Limite de consultas atingido. Aguarde ou preencha manualmente.';

            default:

                return 'Consulta indisponível. Você pode preencher os dados manualmente.';
        }
    }

    loadRegistrationAvailability(): void {

        if (
            this.mode !== 'REGISTER'
            || this.registrationStatusLoading()
        ) {
            return;
        }

        this.registrationStatus.set(null);

        this.registrationStatusLoading.set(true);

        this.registrationStatusFailed.set(false);

        this.service.availability()
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => {
                    this.registrationStatusLoading.set(false);
                })
            )
            .subscribe({
                next: status => {
                    this.registrationStatus.set(status);
                },
                error: () => {
                    this.registrationStatusFailed.set(true);
                }
            });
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
            || this.cepLoading()
            || this.companyLoading()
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

        const phone = normalizeRegistrationPhone(data.phone);

        const commercialPhone =
            normalizeRegistrationPhone(data.commercialPhone);

        if (
            !phone

            || (
                data.commercialPhone.trim()
                && !commercialPhone
            )

            || (
                data.applicantType !== 'INDIVIDUAL'
                && data.applicantType !== 'LEGAL_ENTITY'
            )
        ) {

            this.errorMessage.set(
                'Confira a identificação e os telefones informados.'
            );

            return;
        }

        const isCompany =
            data.applicantType === 'LEGAL_ENTITY';

        const cnpj = isCompany
            ? normalizeRegistrationCnpj(data.cnpj)
            : null;

        const legalName = isCompany
            ? this.optional(data.legalName)
            : null;

        if (isCompany && (!cnpj || !legalName)) {

            this.errorMessage.set(
                'Informe um CNPJ válido e a razão social.'
            );

            return;
        }

        const applicant: RegistrationApplicant = {

            type: data.applicantType,

            cnpj,

            legalName,

            tradeName: isCompany
                ? this.optional(data.tradeName)
                : null,

            cnaeCode: isCompany
                ? this.optional(data.cnaeCode)
                : null
        };

        const request: TenantRegistrationRequest = {

            establishmentName: data.establishmentName.trim(),

            requestedSlug: data.requestedSlug.trim(),

            segment: data.segment,

            ownerFullName: data.ownerFullName.trim(),

            ownerEmail: data.ownerEmail.trim().toLowerCase(),

            phone,

            commercialPhone,

            postalCode: normalizeRegistrationCep(data.postalCode),

            city: this.optional(data.city),

            state: this.optional(data.state.toUpperCase()),

            addressLine: this.optional(data.addressLine),

            addressNumber: this.optional(data.addressNumber),

            addressComplement: this.optional(data.addressComplement),

            neighborhood: this.optional(data.neighborhood),

            description: this.optional(data.description),

            websiteUrl: null,

            instagramUrl: null,

            timezone: 'America/Sao_Paulo',

            termsVersion: this.terms.version,

            termsAccepted: data.termsAccepted,

            applicant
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

        if (
            error.status === 503
            && this.mode === 'REGISTER'
        ) {

            this.loadRegistrationAvailability();

            this.errorMessage.set(
                'Servi\u00E7o temporariamente indispon\u00EDvel. Tente novamente mais tarde.'
            );

            return;
        }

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
