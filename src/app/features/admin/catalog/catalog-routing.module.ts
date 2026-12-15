import { NgModule } from '@angular/core';

import {
    RouterModule,
    Routes
} from '@angular/router';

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

const routes: Routes = [
    {
        path: '',
        pathMatch: 'full',
        redirectTo: 'categories'
    },
    {
        path: 'categories',
        component: CategoryListComponent,
        title: 'Categorias | SpaFlow'
    },
    {
        path: 'categories/new',
        component: CategoryFormComponent,
        title: 'Nova categoria | SpaFlow'
    },
    {
        path: 'categories/:id/edit',
        component: CategoryFormComponent,
        title: 'Editar categoria | SpaFlow'
    },
    {
        path: 'services',
        component: ServiceListComponent,
        title: 'Serviços | SpaFlow'
    },
    {
        path: 'services/new',
        component: ServiceFormComponent,
        title: 'Novo serviço | SpaFlow'
    },
    {
        path: 'services/:id/edit',
        component: ServiceFormComponent,
        title: 'Editar serviço | SpaFlow'
    }
];

@NgModule({
    imports: [
        RouterModule.forChild(routes)
    ],

    exports: [
        RouterModule
    ]
})
export class CatalogRoutingModule { }
