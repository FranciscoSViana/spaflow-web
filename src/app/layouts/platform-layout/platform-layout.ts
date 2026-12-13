import {
  Component,
  computed,
  inject
} from '@angular/core';

import {
  AuthService
} from '../../core/auth/services/auth';

@Component({
  selector: 'app-platform-layout',
  standalone: false,
  templateUrl: './platform-layout.html',
  styleUrl: './platform-layout.scss'
})
export class PlatformLayout {

  private readonly auth = inject(AuthService);

  readonly canManageAccess = computed(() =>

    this.auth.hasRole(
      ['PLATFORM_OWNER'],
      'PLATFORM'
    )
  );
}
