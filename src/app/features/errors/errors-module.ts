import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ErrorsRoutingModule } from './errors-routing-module';
import { Forbidden } from './forbidden/forbidden';
import { NotFound } from './not-found/not-found';
import { SharedModule } from '../../shared/shared-module';

@NgModule({
  declarations: [Forbidden, NotFound],
  imports: [CommonModule, ErrorsRoutingModule, SharedModule],
})
export class ErrorsModule { }
