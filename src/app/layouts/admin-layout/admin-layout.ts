import {
  Component,
  inject,
  signal
} from '@angular/core';

import {
  AdminNavigationService
} from '../../core/auth/services/admin-navigation.service';

@Component({

  selector: 'app-admin-layout',

  standalone: false,

  templateUrl: './admin-layout.html',

  styleUrl: './admin-layout.scss'
})
export class AdminLayout {

  private readonly navigation =
    inject(AdminNavigationService);

  readonly menuOpen = signal(false);

  readonly navigationGroups =
    this.navigation.groups;

  readonly navigationLoading =
    this.navigation.loading;

  readonly navigationReady =
    this.navigation.ready;

  readonly navigationFailed =
    this.navigation.failed;

  readonly hasNavigation =
    this.navigation.hasNavigation;

  toggleMenu(): void {

    this.menuOpen.update(
      open => !open
    );
  }

  closeMenu(): void {

    this.menuOpen.set(false);
  }
}
