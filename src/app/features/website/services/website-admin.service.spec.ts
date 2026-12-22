import { TestBed } from '@angular/core/testing';

import {
    provideHttpClient,
    withInterceptors,
    HttpErrorResponse
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    describe,
    beforeEach,
    afterEach,
    it,
    expect,
    vi
} from 'vitest';

import { Router } from '@angular/router';

import {
    environment
} from '../../../../environments/environment';

import {
    AUTHENTICATION_CONTEXT
} from '../../../core/auth/context/authentication-context';

import {
    authInterceptor
} from '../../../core/auth/interceptors/auth-interceptor';

import {
    AuthService
} from '../../../core/auth/services/auth';

import {
    WebsiteAdminService
} from './website-admin.service';

import {
    WebsiteEditorTarget
} from '../models/website-editor-target.model';

import {
    WebsiteContent
} from '../models/website.model';

const tenantId =
    'aa18ce6d-d4d6-4450-aa52-9313f2199420';

const otherTenantId =
    'bb18ce6d-d4d6-4450-aa52-9313f2199420';

const platform: WebsiteEditorTarget = {
    context: 'PLATFORM',
    siteKey: 'platform'
};

const tenant: WebsiteEditorTarget = {
    context: 'TENANT',
    siteKey: tenantId
};

const content: WebsiteContent = {

    name: 'SpaFlow',

    tagline: null,

    description: null,

    logoUrl: null,

    theme: {

        primaryColor: '#335B48',

        secondaryColor: '#65734B',

        backgroundColor: '#F5F0E6',

        surfaceColor: '#FFFFFF',

        textColor: '#263D31',

        headingFont: 'SERIF',

        bodyFont: 'SANS',

        borderRadius: 12
    },

    hero: {

        title: 'SpaFlow',

        subtitle: null,

        imageUrl: null,

        buttonLabel: null,

        action: 'NONE'
    },

    contact: {

        email: null,

        whatsappPhone: null
    },

    city: null,

    state: null,

    segment: null,

    listed: false,

    sections: []
};

describe('WebsiteAdminService', () => {

    let service: WebsiteAdminService;

    let http: HttpTestingController;

    const baseUrl =
        `${environment.apiUrl}/website/admin`;

    beforeEach(() => {

        TestBed.resetTestingModule();

        TestBed.configureTestingModule({

            providers: [
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        });

        service = TestBed.inject(WebsiteAdminService);

        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {

        try {

            http.verify();

        } finally {

            TestBed.resetTestingModule();
        }
    });

    it('should load the platform editor', () => {

        service.get(platform).subscribe();

        const request =
            http.expectOne(`${baseUrl}/platform`);

        expect(request.request.method).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('PLATFORM');

        request.flush({});
    });

    it('should load the tenant editor', () => {

        service.get(tenant).subscribe();

        const request =
            http.expectOne(`${baseUrl}/${tenantId}`);

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush({});
    });

    it('should save a draft with expected revision', () => {

        service.saveDraft(platform, {

            expectedRevision: 3,

            content

        }).subscribe();

        const request =
            http.expectOne(`${baseUrl}/platform/draft`);

        expect(request.request.method).toBe('PUT');

        expect(request.request.body).toEqual({
            expectedRevision: 3,
            content
        });

        request.flush({});
    });

    it('should publish with expected revision', () => {

        service.publish(platform, {
            expectedRevision: 7
        }).subscribe();

        const request =
            http.expectOne(`${baseUrl}/platform/publish`);

        expect(request.request.method).toBe('POST');

        expect(request.request.body).toEqual({
            expectedRevision: 7
        });

        request.flush({});
    });

    it('should unpublish with expected revision', () => {

        service.unpublish(tenant, {
            expectedRevision: 8
        }).subscribe();

        const request =
            http.expectOne(`${baseUrl}/${tenantId}/unpublish`);

        expect(request.request.method).toBe('POST');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush({});
    });

    it('should paginate version history', () => {

        service.listVersions(
            platform,
            2,
            20
        ).subscribe();

        const request = http.expectOne(

            req =>
                req.url === `${baseUrl}/platform/versions`
        );

        expect(
            request.request.params.get('page')
        ).toBe('2');

        expect(
            request.request.params.get('size')
        ).toBe('20');

        request.flush([]);
    });

    it('should retrieve a specific version', () => {

        service.getVersion(
            platform,
            4
        ).subscribe();

        const request = http.expectOne(
            `${baseUrl}/platform/versions/4`
        );

        expect(request.request.method).toBe('GET');

        request.flush({
            version: 4,
            content
        });
    });

    it('should restore a version with concurrency control', () => {

        service.restore(platform, {

            expectedRevision: 9,

            sourceVersion: 3

        }).subscribe();

        const request = http.expectOne(
            `${baseUrl}/platform/restore`
        );

        expect(request.request.method).toBe('POST');

        expect(request.request.body).toEqual({

            expectedRevision: 9,

            sourceVersion: 3
        });

        request.flush({});
    });

    it('should reject an invalid tenant identifier', () => {

        const onError = vi.fn();

        service.get({

            context: 'TENANT',

            siteKey: 'invalid'
        })
            .subscribe({
                error: onError
            });

        expect(onError).toHaveBeenCalledTimes(1);

        http.expectNone(
            request => request.url.startsWith(baseUrl)
        );
    });

    it('should reject invalid version numbers', () => {

        const onError = vi.fn();

        service.getVersion(
            platform,
            0
        ).subscribe({
            error: onError
        });

        expect(onError).toHaveBeenCalledTimes(1);

        http.expectNone(
            request => request.url.startsWith(baseUrl)
        );
    });
});

describe('Website admin authentication isolation', () => {

    let service: WebsiteAdminService;

    let http: HttpTestingController;

    const refresh = vi.fn();

    const baseUrl =
        `${environment.apiUrl}/website/admin`;

    beforeEach(() => {

        TestBed.resetTestingModule();

        refresh.mockReset();

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(
                    withInterceptors([authInterceptor])
                ),

                provideHttpClientTesting(),

                {

                    provide: AuthService,

                    useValue: {

                        busy: () => false,

                        isAuthenticated: () => true,

                        generation: () => 1,

                        getAccessToken: (context: string) =>
                            context === 'PLATFORM'
                                ? 'platform-test-token'
                                : 'tenant-test-token',

                        user: (context: string) => ({

                            userId:
                                'cc18ce6d-d4d6-4450-aa52-9313f2199420',

                            context,

                            tenantId: context === 'TENANT'
                                ? tenantId
                                : null
                        }),

                        refresh
                    }
                },

                {

                    provide: Router,

                    useValue: {

                        url: '/admin/website',

                        navigate: vi.fn()
                    }
                }
            ]
        });

        service = TestBed.inject(WebsiteAdminService);

        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {

        try {

            http.verify();

        } finally {

            TestBed.resetTestingModule();
        }
    });

    it('should send the PLATFORM token only to the platform editor', () => {

        service.get(platform).subscribe();

        const request = http.expectOne(
            `${baseUrl}/platform`
        );

        expect(
            request.request.headers.get('Authorization')
        ).toBe('Bearer platform-test-token');

        request.flush({});
    });

    it('should send the TENANT token to the current tenant editor', () => {

        service.get(tenant).subscribe();

        const request = http.expectOne(
            `${baseUrl}/${tenantId}`
        );

        expect(
            request.request.headers.get('Authorization')
        ).toBe('Bearer tenant-test-token');

        request.flush({});
    });

    it('should reject a website from another tenant before HTTP', () => {

        let response: HttpErrorResponse | undefined;

        service.get({

            context: 'TENANT',

            siteKey: otherTenantId

        }).subscribe({

            error: error => {
                response = error;
            }
        });

        expect(response?.status).toBe(403);

        http.expectNone(
            `${baseUrl}/${otherTenantId}`
        );
    });

    it('should not automatically repeat publication after HTTP 401', () => {

        const onError = vi.fn();

        service.publish(tenant, {

            expectedRevision: 3

        }).subscribe({

            error: onError
        });

        const request = http.expectOne(
            `${baseUrl}/${tenantId}/publish`
        );

        request.flush(null, {

            status: 401,

            statusText: 'Unauthorized'
        });

        expect(onError).toHaveBeenCalledTimes(1);

        expect(refresh).not.toHaveBeenCalled();

        http.expectNone(
            `${baseUrl}/${tenantId}/publish`
        );
    });
});
