import {
  Component,
  DestroyRef,
  inject,
  input,
  signal
} from '@angular/core';

import { Router } from '@angular/router';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { AuthService } from '../../../core/auth/services/auth';

import {
  AUTH_CONTEXT_ROUTES,
  AuthenticationContext
} from '../../../core/auth/models/auth';

@Component({
  selector: 'app-session-menu',
  standalone: false,
  templateUrl: './session-menu.html',
  styleUrl: './session-menu.scss'
})
export class SessionMenu {

  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly auth = inject(AuthService);

  readonly context =
    input.required<AuthenticationContext>();

  readonly logoutError = signal(false);

  logout(): void {

    const context = this.context();

    if (this.auth.busy(context)) {
      return;
    }

    this.logoutError.set(false);

    this.auth.logout(context)
      .pipe(
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({

        next: () => {

          void this.router.navigate(
            [AUTH_CONTEXT_ROUTES[context].login],
            {
              replaceUrl: true
            }
          );
        },

        error: () => {
          this.logoutError.set(true);
        }
      });
  }
}
