import {
  Component,
  inject
} from '@angular/core';

import {
  AuthService
} from '../../../core/auth/services/auth';

@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard {

  readonly auth = inject(AuthService);
}
