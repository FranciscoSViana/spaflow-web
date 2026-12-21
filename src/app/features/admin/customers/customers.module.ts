import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { CustomersRoutingModule } from './customers-routing.module';
import { CustomerListComponent } from './components/customer-list/customer-list.component';
import { CustomerDetailsComponent } from './components/customer-details/customer-details.component';
import { CustomerLinkReviewComponent } from './components/customer-link-review/customer-link-review.component';
import { CustomerFormComponent } from './components/customer-form/customer-form.component';

@NgModule({
  declarations: [CustomerListComponent, CustomerDetailsComponent, CustomerFormComponent, CustomerLinkReviewComponent],
  imports: [CommonModule, ReactiveFormsModule, CustomersRoutingModule]
})
export class CustomersModule {}
