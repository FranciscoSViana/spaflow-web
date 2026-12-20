import { NgModule } from '@angular/core';
import { RouterModule,Routes } from '@angular/router';
import { tenantPermissionGuard } from '../../../core/auth/guards/tenant-permission.guard';
import { tenantPermissionData } from '../../../core/auth/policies/tenant-route-permission.policy';
import { TENANT_PERMISSIONS as P } from '../../../core/auth/constants/tenant-permissions.constants';
import { DashboardReportsComponent } from './components/dashboard-reports/dashboard-reports.component';

export const REPORT_ROUTES: Routes = [
  {path:'operational',component:DashboardReportsComponent,canActivate:[tenantPermissionGuard],data:{...tenantPermissionData('ALL',P.DASHBOARD_OPERATIONAL_READ),reportArea:'operational'},title:'Indicadores de agenda | SpaFlow'},
  {path:'financial',component:DashboardReportsComponent,canActivate:[tenantPermissionGuard],data:{...tenantPermissionData('ALL',P.DASHBOARD_FINANCIAL_READ),reportArea:'financial'},title:'Dashboard financeiro | SpaFlow'},
  {path:'performance',component:DashboardReportsComponent,canActivate:[tenantPermissionGuard],data:{...tenantPermissionData('ALL',P.DASHBOARD_PERFORMANCE_READ),reportArea:'performance'},title:'Dashboard de desempenho | SpaFlow'}
];
@NgModule({imports:[RouterModule.forChild(REPORT_ROUTES)],exports:[RouterModule]})
export class ReportsRoutingModule {}
