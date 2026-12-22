import {
    Component,
    Input,
    OnInit,
    inject
} from '@angular/core';

import {
    BehaviorSubject,
    Observable,
    catchError,
    map,
    of,
    startWith,
    switchMap
} from 'rxjs';

import {
    ESTABLISHMENT_SEGMENTS,
    EstablishmentSegment,
    WebsiteDirectoryFilter,
    WebsiteDirectoryPage
} from '../../models/website.model';

import {
    PublicWebsiteService
} from '../../services/public-website.service';

interface DirectoryViewState {
    loading: boolean;
    error: boolean;
    result: WebsiteDirectoryPage | null;
}

@Component({
    selector: 'app-website-directory',
    standalone: false,
    templateUrl: './website-directory.component.html',
    styleUrl: './website-directory.component.scss'
})
export class WebsiteDirectoryComponent implements OnInit {

    private readonly websiteService =
        inject(PublicWebsiteService);

    @Input()
    embedded = false;

    readonly segments = ESTABLISHMENT_SEGMENTS;

    search = '';

    segment: EstablishmentSegment | null = null;

    private readonly filter$ =
        new BehaviorSubject<WebsiteDirectoryFilter>({
            search: '',
            segment: null,
            page: 0,
            size: 12
        });

    readonly state$: Observable<DirectoryViewState> =
        this.filter$.pipe(

            switchMap(filter =>
                this.websiteService.getEstablishments(filter).pipe(

                    map(result => ({
                        loading: false,
                        error: false,
                        result
                    })),

                    catchError(() =>
                        of({
                            loading: false,
                            error: true,
                            result: null
                        })
                    ),

                    startWith({
                        loading: true,
                        error: false,
                        result: null
                    })
                )
            )
        );

    ngOnInit(): void {

        if (this.embedded) {

            this.filter$.next({
                search: '',
                segment: null,
                page: 0,
                size: 6
            });
        }
    }

    applyFilters(): void {

        if (this.embedded) {
            return;
        }

        this.filter$.next({
            search: this.search.trim(),
            segment: this.segment,
            page: 0,
            size: 12
        });
    }

    clearFilters(): void {

        this.search = '';
        this.segment = null;

        this.applyFilters();
    }

    changePage(page: number): void {

        if (page < 0 || this.embedded) {
            return;
        }

        this.filter$.next({
            ...this.filter$.value,
            page
        });
    }

    retry(): void {
        this.filter$.next({
            ...this.filter$.value
        });
    }

    segmentLabel(segment: EstablishmentSegment): string {

        return this.segments.find(
            item => item.value === segment
        )?.label ?? 'Estabelecimento';
    }

    imageUrl(value: string | null): string | null {

        if (!value) {
            return null;
        }

        try {

            const url = new URL(value);

            return url.protocol === 'https:'
                && !url.username
                && !url.password
                && !url.hash
                ? url.href
                : null;

        } catch {
            return null;
        }
    }
}
