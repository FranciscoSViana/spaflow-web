import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { FinancialRoutingModule } from './financial-routing.module';
import { FinancialOverviewComponent } from './components/financial-overview/financial-overview.component';
@NgModule({declarations:[FinancialOverviewComponent],imports:[CommonModule,ReactiveFormsModule,FinancialRoutingModule]})
export class FinancialModule {}
