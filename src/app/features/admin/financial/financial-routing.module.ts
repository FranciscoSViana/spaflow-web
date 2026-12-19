import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { tenantPermissionGuard } from '../../../core/auth/guards/tenant-permission.guard';
import { tenantPermissionData } from '../../../core/auth/policies/tenant-route-permission.policy';
import { TENANT_PERMISSIONS } from '../../../core/auth/constants/tenant-permissions.constants';
import { FinancialOverviewComponent } from './components/financial-overview/financial-overview.component';
export const FINANCIAL_ROUTES: Routes = [
  {path:'',pathMatch:'full',component:FinancialOverviewComponent,canActivate:[tenantPermissionGuard],
    data:tenantPermissionData('ALL',TENANT_PERMISSIONS.FINANCE_READ),title:'Financeiro | SpaFlow'}
];
@NgModule({imports:[RouterModule.forChild(FINANCIAL_ROUTES)],exports:[RouterModule]})
export class FinancialRoutingModule {}
