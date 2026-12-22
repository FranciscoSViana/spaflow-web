import { NgModule } from '@angular/core';

import { CommonModule } from '@angular/common';

import {
    LegalRoutingModule
} from './legal-routing-module';

import {
    LegalDocumentComponent
} from './pages/legal-document/legal-document.component';

@NgModule({

    declarations: [
        LegalDocumentComponent
    ],

    imports: [
        CommonModule,
        LegalRoutingModule
    ]
})
export class LegalModule { }
