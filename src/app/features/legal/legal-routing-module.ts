import { NgModule } from '@angular/core';

import {
    RouterModule,
    Routes
} from '@angular/router';

import {
    LegalDocumentComponent
} from './pages/legal-document/legal-document.component';

import {
    TERMS_DOCUMENT_V2,
    PRIVACY_DOCUMENT_V2
} from './config/legal-documents.config';

const routes: Routes = [

    {
        path: '',
        pathMatch: 'full',
        redirectTo: 'termos/v2'
    },

    {
        path: 'termos/v2',
        pathMatch: 'full',

        component: LegalDocumentComponent,

        data: {
            document: TERMS_DOCUMENT_V2
        },

        title: 'Termos de Uso | SpaFlow'
    },

    {
        path: 'privacidade/v2',
        pathMatch: 'full',

        component: LegalDocumentComponent,

        data: {
            document: PRIVACY_DOCUMENT_V2
        },

        title: 'Política de Privacidade | SpaFlow'
    },

    {
        path: '**',

        component: LegalDocumentComponent,

        data: {
            document: null
        },

        title: 'Documento não encontrado | SpaFlow'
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
export class LegalRoutingModule { }
