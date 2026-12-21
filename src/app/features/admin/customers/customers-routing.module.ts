import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { tenantPermissionGuard } from '../../../core/auth/guards/tenant-permission.guard';
import { TENANT_PERMISSIONS } from '../../../core/auth/constants/tenant-permissions.constants';
import { tenantPermissionData } from '../../../core/auth/policies/tenant-route-permission.policy';
import { CustomerListComponent } from './components/customer-list/customer-list.component';
import { CustomerDetailsComponent } from './components/customer-details/customer-details.component';
import { roleGuard } from '../../../core/auth/guards/role-guard';
import { CustomerLinkReviewComponent } from './components/customer-link-review/customer-link-review.component';
import { CustomerFormComponent } from './components/customer-form/customer-form.component';

export const CUSTOMERS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', component: CustomerListComponent, canActivate: [tenantPermissionGuard],
    data: tenantPermissionData('ALL', TENANT_PERMISSIONS.CUSTOMERS_READ), title: 'Clientes | SpaFlow' },
  { path: 'new', component: CustomerFormComponent, canActivate: [tenantPermissionGuard],
    data: tenantPermissionData('ALL', TENANT_PERMISSIONS.CUSTOMERS_READ, TENANT_PERMISSIONS.CUSTOMERS_CREATE), title: 'Novo cliente | SpaFlow' },
  { path: ':id/edit', component: CustomerFormComponent, canActivate: [tenantPermissionGuard],
    data: tenantPermissionData('ALL', TENANT_PERMISSIONS.CUSTOMERS_READ, TENANT_PERMISSIONS.CUSTOMERS_UPDATE), title: 'Editar cliente | SpaFlow' },
  { path: ':id/link-review', component: CustomerLinkReviewComponent, canActivate: [roleGuard, tenantPermissionGuard],
    canDeactivate: [(component: CustomerLinkReviewComponent) => component.canLeave()],
    data: { ...tenantPermissionData('ALL', TENANT_PERMISSIONS.CUSTOMERS_READ), context: 'TENANT', roles: ['TENANT_OWNER'] },
    title: 'Revisão de vínculo | SpaFlow' },
  { path: ':id', component: CustomerDetailsComponent, canActivate: [tenantPermissionGuard],
    data: tenantPermissionData('ALL', TENANT_PERMISSIONS.CUSTOMERS_READ), title: 'Detalhes do cliente | SpaFlow' }
];

@NgModule({ imports: [RouterModule.forChild(CUSTOMERS_ROUTES)], exports: [RouterModule] })
export class CustomersRoutingModule {}
