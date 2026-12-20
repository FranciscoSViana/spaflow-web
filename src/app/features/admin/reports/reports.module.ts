import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { ReportsRoutingModule } from './reports-routing.module';
import { DashboardReportsComponent } from './components/dashboard-reports/dashboard-reports.component';

@NgModule({declarations:[DashboardReportsComponent],imports:[CommonModule,ReactiveFormsModule,ReportsRoutingModule]})
export class ReportsModule {}
