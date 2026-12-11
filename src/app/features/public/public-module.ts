import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { PublicRoutingModule } from './public-routing-module';
import { Home } from './home/home';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [Home],
  imports: [CommonModule, PublicRoutingModule, SharedModule],
})
export class PublicModule {}
