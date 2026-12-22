import { Injectable, inject } from '@angular/core';

import {
    HttpClient,
    HttpParams
} from '@angular/common/http';

import { Observable } from 'rxjs';

import {
    environment
} from '../../../../environments/environment';

import {
    PublicWebsite,
    WebsiteDirectoryFilter,
    WebsiteDirectoryPage
} from '../models/website.model';

@Injectable({
    providedIn: 'root'
})
export class PublicWebsiteService {

    private readonly http = inject(HttpClient);

    private readonly baseUrl =
        `${environment.apiUrl}/website/public`;

    getPlatform(): Observable<PublicWebsite> {

        return this.http.get<PublicWebsite>(
            `${this.baseUrl}/platform`
        );
    }

    getEstablishment(
        slug: string
    ): Observable<PublicWebsite> {

        return this.http.get<PublicWebsite>(
            `${this.baseUrl}/establishments/${encodeURIComponent(slug)}`
        );
    }

    getEstablishments(
        filter: WebsiteDirectoryFilter
    ): Observable<WebsiteDirectoryPage> {

        let params = new HttpParams()
            .set('page', filter.page)
            .set('size', filter.size);

        const search = filter.search.trim();

        if (search) {
            params = params.set('search', search);
        }

        if (filter.segment) {
            params = params.set(
                'segment',
                filter.segment
            );
        }

        return this.http.get<WebsiteDirectoryPage>(
            `${this.baseUrl}/establishments`,
            { params }
        );
    }
}
