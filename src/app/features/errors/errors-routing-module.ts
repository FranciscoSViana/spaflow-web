import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { Forbidden } from './forbidden/forbidden';
import { NotFound } from './not-found/not-found';

const routes: Routes = [
  {
    path: '403',
    component: Forbidden,
    title: 'Acesso negado | SpaFlow'
  },
  {
    path: '404',
    component: NotFound,
    title: 'Página não encontrada | SpaFlow'
  },
  {
    path: '**',
    redirectTo: '404'
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ErrorsRoutingModule { }
