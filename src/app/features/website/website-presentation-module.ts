import { NgModule } from '@angular/core';

import { CommonModule } from '@angular/common';

import { FormsModule } from '@angular/forms';

import { RouterModule } from '@angular/router';

import {
    WebsiteRendererComponent
} from './components/website-renderer/website-renderer.component';

import {
    WebsiteDirectoryComponent
} from './components/website-directory/website-directory.component';

@NgModule({

    declarations: [
        WebsiteRendererComponent,
        WebsiteDirectoryComponent
    ],

    imports: [
        CommonModule,
        FormsModule,
        RouterModule
    ],

    exports: [
        WebsiteRendererComponent,
        WebsiteDirectoryComponent
    ]
})
export class WebsitePresentationModule { }
