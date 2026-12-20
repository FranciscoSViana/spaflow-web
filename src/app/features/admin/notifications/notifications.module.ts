import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { NotificationsRoutingModule } from './notifications-routing.module';
import { NotificationCenterComponent } from './components/notification-center/notification-center.component';
@NgModule({declarations:[NotificationCenterComponent],imports:[CommonModule,ReactiveFormsModule,NotificationsRoutingModule]})
export class NotificationsModule {}
