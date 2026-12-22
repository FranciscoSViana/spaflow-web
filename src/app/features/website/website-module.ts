import { NgModule } from '@angular/core';

import { CommonModule } from '@angular/common';

import {
    WebsiteRoutingModule
} from './website-routing-module';

import {
    WebsitePresentationModule
} from './website-presentation-module';

import {
    PublicWebsiteComponent
} from './pages/public-website/public-website.component';

@NgModule({

    declarations: [
        PublicWebsiteComponent
    ],

    imports: [
        CommonModule,
        WebsitePresentationModule,
        WebsiteRoutingModule
    ],

    exports: [
        WebsitePresentationModule
    ]
})
export class WebsiteModule { }
