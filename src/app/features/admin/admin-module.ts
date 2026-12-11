import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { AdminRoutingModule } from './admin-routing-module';
import { Dashboard } from './dashboard/dashboard';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [Dashboard],
  imports: [CommonModule, AdminRoutingModule, SharedModule],
})
export class AdminModule {}
