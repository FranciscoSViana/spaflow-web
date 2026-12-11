import { Component } from '@angular/core';

@Component({
  selector: 'app-customer-layout',
  standalone: false,
  templateUrl: './customer-layout.html',
  styleUrl: './customer-layout.scss'
})
export class CustomerLayout {

  readonly currentYear =
    new Date().getFullYear();
}
