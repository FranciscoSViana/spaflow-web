import { NgModule } from '@angular/core';

import {
    RouterModule,
    Routes
} from '@angular/router';

import {
    PublicWebsiteComponent
} from './pages/public-website/public-website.component';

import {
    WebsiteDirectoryComponent
} from './components/website-directory/website-directory.component';

const routes: Routes = [

    {
        path: '',
        pathMatch: 'full',
        component: PublicWebsiteComponent,
        data: {
            websiteScope: 'PLATFORM'
        },
        title: 'SpaFlow'
    },

    {
        path: 'estabelecimentos',
        pathMatch: 'full',
        component: WebsiteDirectoryComponent,
        title: 'Estabelecimentos | SpaFlow'
    },

    {
        path: 'estabelecimentos/:slug',
        component: PublicWebsiteComponent,
        data: {
            websiteScope: 'TENANT'
        },
        title: 'Estabelecimento | SpaFlow'
    },

    {
        path: 'cadastro',

        loadChildren: () =>
            import('../onboarding/onboarding-module')
                .then(module => module.OnboardingModule)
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
export class WebsiteRoutingModule { }
