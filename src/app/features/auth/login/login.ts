import {
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal
} from '@angular/core';

import {
  FormBuilder,
  Validators
} from '@angular/forms';

import {
  ActivatedRoute,
  Router
} from '@angular/router';

import { HttpErrorResponse } from '@angular/common/http';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { AuthService } from '../../../core/auth/services/auth';

import {
  AUTH_CONTEXT_ROUTES,
  AuthenticationContext,
  isTenantSelection
} from '../../../core/auth/models/auth';

import {
  resolveRouteContext
} from '../../../core/auth/guards/auth-guard';

@Component({
  selector: 'app-login',
  standalone: false,
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login implements OnInit {

  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly auth = inject(AuthService);

  readonly context: AuthenticationContext =
    resolveRouteContext(this.route.snapshot);

  readonly errorMessage = signal<string | null>(null);
  readonly initializing = signal(true);
  readonly showPassword = signal(false);

  readonly form = this.formBuilder.nonNullable.group({

    email: [
      '',
      [
        Validators.required,
        Validators.email,
        Validators.maxLength(254)
      ]
    ],

    password: [
      '',
      Validators.required
    ]
  });

  get heading(): string {

    switch (this.context) {
      case 'PLATFORM':
        return 'Administração da plataforma';

      case 'CUSTOMER':
        return 'Bem-vindo ao seu momento';

      default:
        return 'Acesse seu estabelecimento';
    }
  }

  get description(): string {

    switch (this.context) {
      case 'PLATFORM':
        return 'Gerencie a plataforma SpaFlow.';

      case 'CUSTOMER':
        return 'Acompanhe seus agendamentos e atendimentos.';

      default:
        return 'Gerencie sua equipe, agenda e clientes.';
    }
  }

  ngOnInit(): void {

    this.auth.restoreSession(this.context)
      .pipe(
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(authenticated => {

        this.initializing.set(false);

        if (authenticated) {
          this.navigateAfterLogin();
        }
      });
  }

  togglePassword(): void {
    this.showPassword.update(value => !value);
  }

  submit(): void {

    if (
      this.auth.busy(this.context)
      || this.initializing()
    ) {
      return;
    }

    this.errorMessage.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const values = this.form.getRawValue();

    this.auth.login(
      {
        email: values.email.trim(),
        password: values.password
      },
      this.context
    )
      .pipe(
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({

        next: response => {

          this.form.controls.password.reset();

          if (!isTenantSelection(response)) {
            this.navigateAfterLogin();
          }
        },

        error: error => {

          this.form.controls.password.reset();

          this.errorMessage.set(
            this.resolveError(error)
          );
        }
      });
  }

  selectTenant(tenantId: string): void {

    this.errorMessage.set(null);

    this.auth.selectTenant(tenantId)
      .pipe(
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({

        next: () => this.navigateAfterLogin(),

        error: error => {
          this.errorMessage.set(
            this.resolveError(error)
          );
        }
      });
  }

  cancelSelection(): void {

    this.auth.cancelTenantSelection();
    this.errorMessage.set(null);
  }

  private navigateAfterLogin(): void {

    const returnUrl =
      this.route.snapshot.queryParamMap.get('returnUrl');

    const slug =
      this.route.snapshot.paramMap.get('slug');

    const prefix = this.context === 'PLATFORM'
      ? '/platform'
      : this.context === 'CUSTOMER'
        ? '/customer'
        : '/admin';

    const validReturnUrl =
      returnUrl !== null
      && (
        returnUrl === prefix
        || returnUrl.startsWith(`${prefix}/`)
      )
      && !returnUrl.includes('\\')
      && !returnUrl.includes('//')
      && !returnUrl.includes('%')
      && !returnUrl.includes('..')
      && !returnUrl.includes('(')
      && !returnUrl.includes(')')
      && !returnUrl.startsWith(`${prefix}/login`);

    if (validReturnUrl) {

      void this.router.navigateByUrl(
        returnUrl,
        {
          replaceUrl: true
        }
      );

      return;
    }

    if (
      this.context === 'CUSTOMER'
      && slug
      && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    ) {

      void this.router.navigate(
        ['/spa', slug],
        {
          replaceUrl: true
        }
      );

      return;
    }

    void this.router.navigate(
      [AUTH_CONTEXT_ROUTES[this.context].home],
      {
        replaceUrl: true
      }
    );
  }

  private resolveError(error: unknown): string {

    if (error instanceof HttpErrorResponse) {

      switch (error.status) {

        case 0:
          return 'Não foi possível conectar ao servidor.';

        case 400:
          return 'Verifique os dados informados.';

        case 401:
        case 403:
          return 'Não foi possível autenticar com os dados informados.';

        case 429:
          return 'Muitas tentativas. Aguarde antes de tentar novamente.';

        default:
          return 'Não foi possível entrar. Tente novamente.';
      }
    }

    return 'Não foi possível concluir a autenticação.';
  }
}
