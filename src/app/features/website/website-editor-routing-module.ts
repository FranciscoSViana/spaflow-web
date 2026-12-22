import { NgModule } from '@angular/core';

import {
    RouterModule,
    Routes
} from '@angular/router';

import {
    WebsiteEditorComponent
} from './components/website-editor/website-editor.component';

import {
    websiteEditorPendingGuard
} from './guards/website-editor-pending.guard';

const routes: Routes = [

    {
        path: '',
        pathMatch: 'full',

        component: WebsiteEditorComponent,

        canDeactivate: [
            websiteEditorPendingGuard
        ],

        title: 'Personalizar site | SpaFlow'
    }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class WebsiteEditorRoutingModule { }
