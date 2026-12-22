import { NgModule } from '@angular/core';

import { CommonModule } from '@angular/common';

import { FormsModule } from '@angular/forms';

import {
    WebsiteEditorComponent
} from './components/website-editor/website-editor.component';

import {
    WebsitePresentationModule
} from './website-presentation-module';

import {
    WebsiteEditorRoutingModule
} from './website-editor-routing-module';

@NgModule({

    declarations: [
        WebsiteEditorComponent
    ],

    imports: [
        CommonModule,
        FormsModule,
        WebsitePresentationModule,
        WebsiteEditorRoutingModule
    ]
})
export class WebsiteEditorModule { }
