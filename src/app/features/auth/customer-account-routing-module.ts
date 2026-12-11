import { NgModule } from '@angular/core';

import {
    RouterModule,
    Routes
} from '@angular/router';

import { AuthModule } from './auth-module';

import {
    customerAccountRoutes
} from './auth-routing-module';

import { Login } from './login/login';

const routes: Routes = [
    {
        path: 'login',
        component: Login,
        title: 'Entrar | SpaFlow'
    },
    ...customerAccountRoutes
];

@NgModule({
    imports: [
        RouterModule.forChild(routes),
        AuthModule
    ]
})
export class CustomerAccountRoutingModule { }