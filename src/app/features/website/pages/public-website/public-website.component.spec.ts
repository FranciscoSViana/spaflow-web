import { TestBed } from '@angular/core/testing';

import {
    ActivatedRoute,
    convertToParamMap
} from '@angular/router';

import { Title } from '@angular/platform-browser';

import { HttpErrorResponse } from '@angular/common/http';

import {
    firstValueFrom,
    of,
    throwError,
    toArray
} from 'rxjs';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    PublicWebsiteComponent
} from './public-website.component';

import {
    PublicWebsiteService
} from '../../services/public-website.service';

import {
    createPublicWebsite
} from '../../tests/website-testing.fixture';

describe('PublicWebsiteComponent', () => {

    const website = createPublicWebsite();

    const service = {
        getPlatform: vi.fn<PublicWebsiteService['getPlatform']>(),
        getEstablishment:
            vi.fn<PublicWebsiteService['getEstablishment']>()
    };

    const title = {
        setTitle: vi.fn()
    };

    beforeEach(() => {

        vi.resetAllMocks();

        service.getPlatform.mockReturnValue(of(website));
        service.getEstablishment.mockReturnValue(of(website));
    });

    afterEach(() => {
        TestBed.resetTestingModule();
    });

    function create(
        scope: 'PLATFORM' | 'TENANT',
        slug?: string
    ): PublicWebsiteComponent {

        TestBed.configureTestingModule({
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { websiteScope: scope }
                        },
                        paramMap: of(
                            convertToParamMap(slug ? { slug } : {})
                        )
                    }
                },
                {
                    provide: PublicWebsiteService,
                    useValue: service
                },
                {
                    provide: Title,
                    useValue: title
                }
            ]
        });

        return TestBed.runInInjectionContext(
            () => new PublicWebsiteComponent()
        );
    }

    it('should load the platform and update the document title', async () => {

        const component = create('PLATFORM');

        const states = await firstValueFrom(
            component.state$.pipe(toArray())
        );

        expect(component.platform).toBe(true);
        expect(service.getPlatform).toHaveBeenCalledOnce();

        expect(states).toEqual([
            {
                loading: true,
                website: null,
                error: null
            },
            {
                loading: false,
                website,
                error: null
            }
        ]);

        expect(title.setTitle).toHaveBeenCalledWith(
            `${website.content.name} | SpaFlow`
        );
    });

    it('should load an establishment using its slug', async () => {

        const component = create('TENANT', 'spa-de-teste');

        const states = await firstValueFrom(
            component.state$.pipe(toArray())
        );

        expect(component.platform).toBe(false);

        expect(service.getEstablishment)
            .toHaveBeenCalledWith('spa-de-teste');

        expect(states[states.length - 1].website).toEqual(website);
    });

    it('should reject an absent establishment slug', async () => {

        const component = create('TENANT');

        const state = await firstValueFrom(component.state$);

        expect(state).toEqual({
            loading: false,
            website: null,
            error: 'NOT_FOUND'
        });

        expect(service.getEstablishment).not.toHaveBeenCalled();
    });

    it.each([
        { status: 404, expected: 'NOT_FOUND' },
        { status: 500, expected: 'UNAVAILABLE' },
        { status: 0, expected: 'UNAVAILABLE' }
    ])('should handle HTTP status $status', async test => {

        service.getPlatform.mockReturnValue(
            throwError(
                () => new HttpErrorResponse({ status: test.status })
            )
        );

        const component = create('PLATFORM');

        const states = await firstValueFrom(
            component.state$.pipe(toArray())
        );

        expect(states[states.length - 1]).toEqual({
            loading: false,
            website: null,
            error: test.expected
        });

        expect(title.setTitle).not.toHaveBeenCalled();
    });
});
