import {
  Component,
  DestroyRef,
  inject,
  signal
} from '@angular/core';

import {
  FormBuilder,
  ValidatorFn,
  Validators
} from '@angular/forms';

import {
  ActivatedRoute,
  Router
} from '@angular/router';

import { HttpErrorResponse } from '@angular/common/http';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  Observable,
  finalize
} from 'rxjs';

import {
  CustomerAccountService
} from '../../../core/auth/services/customer-account';

type AccountAction =
  | 'register'
  | 'verify-email'
  | 'resend-verification'
  | 'forgot-password'
  | 'reset-password';

const nonBlank: ValidatorFn = control => {

  const value = control.value;

  return typeof value === 'string'
    && value.trim().length > 0
    ? null
    : { required: true };
};

const passwordPolicy: ValidatorFn = control => {

  const password = String(control.value ?? '');

  return Array.from(password).length >= 12
    && new TextEncoder().encode(password).length <= 72
    ? null
    : { passwordPolicy: true };
};

@Component({
  selector: 'app-customer-account',
  standalone: false,
  templateUrl: './customer-account.html',
  styleUrl: './customer-account.scss'
})
export class CustomerAccount {

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  private readonly accounts =
    inject(CustomerAccountService);

  readonly action =
    this.route.snapshot.data['action'] as AccountAction;

  readonly busy = signal(false);
  readonly success = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({

    fullName: [''],
    email: [''],
    password: [''],
    confirmation: [''],
    token: [
      this.route.snapshot.queryParamMap.get('token') ?? ''
    ]
  });

  constructor() {

    const controls = this.form.controls;

    if (this.action === 'register') {

      controls.fullName.setValidators([
        nonBlank,
        Validators.maxLength(150)
      ]);
    }

    if (this.requiresEmail) {

      controls.email.setValidators([
        Validators.required,
        Validators.email,
        Validators.maxLength(254)
      ]);
    }

    if (this.requiresPassword) {

      controls.password.setValidators([
        Validators.required,
        passwordPolicy
      ]);

      controls.confirmation.setValidators([
        Validators.required
      ]);
    }

    if (this.requiresToken) {

      controls.token.setValidators([
        nonBlank,
        Validators.maxLength(512)
      ]);
    }

    Object.values(controls).forEach(
      control => control.updateValueAndValidity()
    );

    if (
      this.requiresToken
      && controls.token.value
    ) {

      void this.router.navigate(
        [],
        {
          relativeTo: this.route,
          queryParams: {
            token: null
          },
          queryParamsHandling: 'merge',
          replaceUrl: true
        }
      );
    }
  }

  get requiresEmail(): boolean {

    return [
      'register',
      'forgot-password',
      'resend-verification'
    ].includes(this.action);
  }

  get requiresPassword(): boolean {

    return [
      'register',
      'verify-email',
      'reset-password'
    ].includes(this.action);
  }

  get requiresToken(): boolean {

    return [
      'verify-email',
      'reset-password'
    ].includes(this.action);
  }

  get heading(): string {

    const headings: Record<AccountAction, string> = {
      register: 'Crie sua conta',
      'verify-email': 'Confirme seu e-mail',
      'resend-verification': 'Reenviar verificação',
      'forgot-password': 'Recupere sua senha',
      'reset-password': 'Defina sua nova senha'
    };

    return headings[this.action];
  }

  submit(): void {

    if (this.busy() || this.success()) {
      return;
    }

    this.error.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const values = this.form.getRawValue();

    if (
      this.requiresPassword
      && values.password !== values.confirmation
    ) {

      this.error.set('As senhas não coincidem.');
      return;
    }

    const email = values.email.trim();

    let request$: Observable<void>;

    switch (this.action) {

      case 'register':

        request$ = this.accounts.register({
          fullName: values.fullName.trim(),
          email,
          password: values.password
        });

        break;

      case 'verify-email':

        request$ = this.accounts.verifyEmail({
          token: values.token.trim(),
          password: values.password
        });

        break;

      case 'resend-verification':

        request$ = this.accounts.resendVerification({
          email
        });

        break;

      case 'forgot-password':

        request$ = this.accounts.forgotPassword({
          email
        });

        break;

      case 'reset-password':

        request$ = this.accounts.resetPassword({
          token: values.token.trim(),
          password: values.password
        });

        break;
    }

    this.busy.set(true);

    request$.pipe(
      finalize(() => this.busy.set(false)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({

      next: () => {

        this.form.reset({
          fullName: '',
          email: '',
          password: '',
          confirmation: '',
          token: ''
        });

        this.success.set(
          this.resolveSuccess()
        );
      },

      error: error => {

        this.form.controls.password.reset();
        this.form.controls.confirmation.reset();

        this.error.set(
          error instanceof HttpErrorResponse
            && error.status === 429
            ? 'Muitas tentativas. Aguarde e tente novamente.'
            : 'Não foi possível concluir a operação. Verifique os dados ou solicite um novo link.'
        );
      }
    });
  }

  private resolveSuccess(): string {

    switch (this.action) {

      case 'verify-email':
        return 'E-mail confirmado. Você já pode entrar.';

      case 'reset-password':
        return 'Senha atualizada. Entre com sua nova senha.';

      default:
        return 'Se a solicitação for elegível, enviaremos as instruções para o e-mail informado.';
    }
  }
}
