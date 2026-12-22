import {
    Injectable,
    inject
} from '@angular/core';

import {
    HttpClient,
    HttpContext,
    HttpParams
} from '@angular/common/http';

import {
    Observable,
    defer
} from 'rxjs';

import {
    environment
} from '../../../../environments/environment';

import {
    withAuthenticationContext
} from '../../../core/auth/context/authentication-context';

import {
    WebsiteEditorTarget
} from '../models/website-editor-target.model';

import {
    RestoreWebsiteVersionRequest,
    SaveWebsiteDraftRequest,
    WebsiteEditorState,
    WebsitePublicationRequest,
    WebsiteVersion,
    WebsiteVersionDetail
} from '../models/website.model';

@Injectable({
    providedIn: 'root'
})
export class WebsiteAdminService {

    private readonly http = inject(HttpClient);

    private readonly baseUrl =
        `${environment.apiUrl}/website/admin`;

    get(
        target: WebsiteEditorTarget
    ): Observable<WebsiteEditorState> {

        return defer(() =>

            this.http.get<WebsiteEditorState>(
                this.url(target),
                {
                    context: this.context(target)
                }
            )
        );
    }

    saveDraft(
        target: WebsiteEditorTarget,
        request: SaveWebsiteDraftRequest
    ): Observable<WebsiteEditorState> {

        return defer(() =>

            this.http.put<WebsiteEditorState>(
                `${this.url(target)}/draft`,
                request,
                {
                    context: this.context(target)
                }
            )
        );
    }

    publish(
        target: WebsiteEditorTarget,
        request: WebsitePublicationRequest
    ): Observable<WebsiteEditorState> {

        return this.action(
            target,
            'publish',
            request
        );
    }

    unpublish(
        target: WebsiteEditorTarget,
        request: WebsitePublicationRequest
    ): Observable<WebsiteEditorState> {

        return this.action(
            target,
            'unpublish',
            request
        );
    }

    listVersions(
        target: WebsiteEditorTarget,
        page = 0,
        size = 20
    ): Observable<WebsiteVersion[]> {

        const params = new HttpParams()
            .set('page', page)
            .set('size', size);

        return defer(() =>

            this.http.get<WebsiteVersion[]>(
                `${this.url(target)}/versions`,
                {
                    params,
                    context: this.context(target)
                }
            )
        );
    }

    getVersion(
        target: WebsiteEditorTarget,
        version: number
    ): Observable<WebsiteVersionDetail> {

        return defer(() => {

            this.validateVersion(version);

            return this.http.get<WebsiteVersionDetail>(
                `${this.url(target)}/versions/${version}`,
                {
                    context: this.context(target)
                }
            );
        });
    }

    restore(
        target: WebsiteEditorTarget,
        request: RestoreWebsiteVersionRequest
    ): Observable<WebsiteEditorState> {

        return defer(() => {

            this.validateVersion(
                request.sourceVersion
            );

            return this.action(
                target,
                'restore',
                request
            );
        });
    }

    private action(
        target: WebsiteEditorTarget,
        action: 'publish' | 'unpublish' | 'restore',
        request: object
    ): Observable<WebsiteEditorState> {

        return defer(() =>

            this.http.post<WebsiteEditorState>(
                `${this.url(target)}/${action}`,
                request,
                {
                    context: this.context(target)
                }
            )
        );
    }

    private context(
        target: WebsiteEditorTarget
    ): HttpContext {

        return withAuthenticationContext(
            target.context
        );
    }

    private url(
        target: WebsiteEditorTarget
    ): string {

        if (target.context === 'PLATFORM') {

            if (target.siteKey !== 'platform') {

                throw new Error(
                    'Identificação inválida da plataforma.'
                );
            }

        } else {

            const uuid =
                /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

            if (
                !uuid.test(target.siteKey)
                || target.siteKey ===
                '00000000-0000-0000-0000-000000000000'
            ) {

                throw new Error(
                    'Identificação inválida do estabelecimento.'
                );
            }
        }

        return `${this.baseUrl}/${encodeURIComponent(target.siteKey)}`;
    }

    private validateVersion(
        version: number
    ): void {

        if (
            !Number.isSafeInteger(version)
            || version < 1
        ) {

            throw new Error(
                'Versão inválida.'
            );
        }
    }
}
