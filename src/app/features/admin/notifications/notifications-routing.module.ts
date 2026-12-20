import { NgModule } from '@angular/core';
import { RouterModule,Routes } from '@angular/router';
import { tenantPermissionGuard } from '../../../core/auth/guards/tenant-permission.guard';
import { tenantPermissionData } from '../../../core/auth/policies/tenant-route-permission.policy';
import { TENANT_PERMISSIONS } from '../../../core/auth/constants/tenant-permissions.constants';
import { NotificationCenterComponent } from './components/notification-center/notification-center.component';
export const NOTIFICATION_ROUTES:Routes=[
  {path:'',pathMatch:'full',component:NotificationCenterComponent,canActivate:[tenantPermissionGuard],
    data:{...tenantPermissionData('ALL',TENANT_PERMISSIONS.NOTIFICATION_OUTBOX_READ),notificationArea:'outbox'},title:'Notificações | SpaFlow'},
  {path:'preferences',component:NotificationCenterComponent,canActivate:[tenantPermissionGuard],
    data:{...tenantPermissionData('ALL',TENANT_PERMISSIONS.NOTIFICATION_PREFERENCES_READ),notificationArea:'preferences'},title:'Preferências de notificações | SpaFlow'},
  {path:'templates',component:NotificationCenterComponent,canActivate:[tenantPermissionGuard],
    data:{...tenantPermissionData('ALL',TENANT_PERMISSIONS.NOTIFICATION_TEMPLATES_READ),notificationArea:'templates'},title:'Modelos de mensagem | SpaFlow'}
];
@NgModule({imports:[RouterModule.forChild(NOTIFICATION_ROUTES)],exports:[RouterModule]})
export class NotificationsRoutingModule {}
