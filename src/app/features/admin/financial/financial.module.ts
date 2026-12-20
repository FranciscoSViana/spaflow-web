import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { FinancialRoutingModule } from './financial-routing.module';
import { FinancialOverviewComponent } from './components/financial-overview/financial-overview.component';
import { FinancialMutationsComponent } from './components/financial-mutations/financial-mutations.component';
@NgModule({declarations:[FinancialOverviewComponent,FinancialMutationsComponent],imports:[CommonModule,ReactiveFormsModule,FinancialRoutingModule]})
export class FinancialModule {}
