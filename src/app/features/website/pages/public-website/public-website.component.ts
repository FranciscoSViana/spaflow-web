import {
    Component,
    inject
} from '@angular/core';

import {
    ActivatedRoute
} from '@angular/router';

import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    Observable,
    catchError,
    map,
    of,
    startWith,
    switchMap,
    tap
} from 'rxjs';

import { Title } from '@angular/platform-browser';

import {
    PublicWebsite
} from '../../models/website.model';

import {
    PublicWebsiteService
} from '../../services/public-website.service';

interface PublicWebsiteViewState {

    loading: boolean;

    website: PublicWebsite | null;

    error: 'NOT_FOUND' | 'UNAVAILABLE' | null;
}

@Component({
    selector: 'app-public-website',
    standalone: false,
    templateUrl: './public-website.component.html',
    styleUrl: './public-website.component.scss'
})
export class PublicWebsiteComponent {

    private readonly route = inject(ActivatedRoute);

    private readonly service =
        inject(PublicWebsiteService);

    private readonly title = inject(Title);

    readonly platform =
        this.route.snapshot.data['websiteScope'] === 'PLATFORM';

    readonly state$: Observable<PublicWebsiteViewState> =
        this.route.paramMap.pipe(

            switchMap(params => {

                const platform =
                    this.route.snapshot.data['websiteScope']
                    === 'PLATFORM';

                const slug = params.get('slug');

                if (!platform && !slug) {

                    return of<PublicWebsiteViewState>({
                        loading: false,
                        website: null,
                        error: 'NOT_FOUND'
                    });
                }

                const request = platform
                    ? this.service.getPlatform()
                    : this.service.getEstablishment(slug!);

                return request.pipe(

                    tap(website => {
                        this.title.setTitle(
                            `${website.content.name} | SpaFlow`
                        );
                    }),

                    map(website => ({
                        loading: false,
                        website,
                        error: null
                    })),

                    catchError((error: HttpErrorResponse) =>
                        of<PublicWebsiteViewState>({
                            loading: false,
                            website: null,
                            error: error.status === 404
                                ? 'NOT_FOUND'
                                : 'UNAVAILABLE'
                        })
                    ),

                    startWith({
                        loading: true,
                        website: null,
                        error: null
                    })
                );

            })

        );
}
