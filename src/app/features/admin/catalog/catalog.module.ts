import { NgModule } from '@angular/core';

import { CommonModule } from '@angular/common';

import { ReactiveFormsModule } from '@angular/forms';

import {
    CatalogRoutingModule
} from './catalog-routing.module';

import {
    CategoryListComponent
} from './components/category-list/category-list.component';

import {
    CategoryFormComponent
} from './components/category-form/category-form.component';

import {
    ServiceListComponent
} from './components/service-list/service-list.component';

import {
    ServiceFormComponent
} from './components/service-form/service-form.component';

@NgModule({

    declarations: [

        CategoryListComponent,

        CategoryFormComponent,

        ServiceListComponent,

        ServiceFormComponent
    ],

    imports: [

        CommonModule,

        ReactiveFormsModule,

        CatalogRoutingModule
    ]
})
export class CatalogModule { }
