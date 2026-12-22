import { TestBed } from '@angular/core/testing';

import {
    Subscription,
    of,
    throwError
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
    EstablishmentSegment,
    WebsiteDirectoryPage
} from '../../models/website.model';

import {
    PublicWebsiteService
} from '../../services/public-website.service';

import {
    WebsiteDirectoryComponent
} from './website-directory.component';

describe('WebsiteDirectoryComponent', () => {

    let component: WebsiteDirectoryComponent;
    let subscriptions: Subscription;

    const page: WebsiteDirectoryPage = {
        content: [],
        page: 0,
        size: 12,
        hasNext: false
    };

    let service: {
        getEstablishments: ReturnType<
            typeof vi.fn<PublicWebsiteService['getEstablishments']>
        >;
    };

    beforeEach(() => {

        subscriptions = new Subscription();

        service = {
            getEstablishments:
                vi.fn<PublicWebsiteService['getEstablishments']>()
                    .mockReturnValue(of(page))
        };

        TestBed.configureTestingModule({
            providers: [
                {
                    provide: PublicWebsiteService,
                    useValue: service
                }
            ]
        });

        component = TestBed.runInInjectionContext(
            () => new WebsiteDirectoryComponent()
        );
    });

    afterEach(() => {
        subscriptions.unsubscribe();
        TestBed.resetTestingModule();
    });

    function observe(): void {
        subscriptions.add(component.state$.subscribe());
    }

    it('should request the initial directory page', () => {

        observe();

        expect(service.getEstablishments).toHaveBeenCalledWith({
            search: '',
            segment: null,
            page: 0,
            size: 12
        });
    });

    it('should emit loading followed by success', () => {

        const states: unknown[] = [];

        subscriptions.add(
            component.state$.subscribe(state => states.push(state))
        );

        expect(states).toEqual([
            {
                loading: true,
                error: false,
                result: null
            },
            {
                loading: false,
                error: false,
                result: page
            }
        ]);
    });

    it('should handle request errors', () => {

        service.getEstablishments.mockReturnValue(
            throwError(() => new Error('Unavailable'))
        );

        const states: unknown[] = [];

        subscriptions.add(
            component.state$.subscribe(state => states.push(state))
        );

        expect(states[states.length - 1]).toEqual({
            loading: false,
            error: true,
            result: null
        });
    });

    it('should initialize embedded directory with six items', () => {

        component.embedded = true;
        component.ngOnInit();

        observe();

        expect(service.getEstablishments).toHaveBeenCalledWith({
            search: '',
            segment: null,
            page: 0,
            size: 6
        });
    });

    it('should preserve normal pagination during initialization', () => {

        component.ngOnInit();
        observe();

        expect(service.getEstablishments).toHaveBeenCalledWith({
            search: '',
            segment: null,
            page: 0,
            size: 12
        });
    });

    it('should trim search and reset pagination', () => {

        observe();

        component.search = '  Spa  ';
        component.segment = 'SPA';

        component.applyFilters();

        expect(service.getEstablishments).toHaveBeenLastCalledWith({
            search: 'Spa',
            segment: 'SPA',
            page: 0,
            size: 12
        });
    });

    it('should clear filters', () => {

        observe();

        component.search = 'Spa';
        component.segment = 'SPA';

        component.clearFilters();

        expect(component.search).toBe('');
        expect(component.segment).toBeNull();

        expect(service.getEstablishments).toHaveBeenLastCalledWith({
            search: '',
            segment: null,
            page: 0,
            size: 12
        });
    });

    it('should paginate and retry the current page', () => {

        observe();

        component.changePage(2);
        component.retry();

        expect(service.getEstablishments).toHaveBeenLastCalledWith({
            search: '',
            segment: null,
            page: 2,
            size: 12
        });

        expect(service.getEstablishments).toHaveBeenCalledTimes(3);
    });

    it('should ignore negative pages', () => {

        observe();

        component.changePage(-1);

        expect(service.getEstablishments).toHaveBeenCalledTimes(1);
    });

    it('should ignore filters and navigation when embedded', () => {

        component.embedded = true;
        component.ngOnInit();

        observe();

        component.applyFilters();
        component.changePage(1);

        expect(service.getEstablishments).toHaveBeenCalledTimes(1);
    });

    it('should resolve segment labels and unknown fallback', () => {

        expect(component.segmentLabel('SPA')).toBe('Spa');

        expect(
            component.segmentLabel('UNKNOWN' as EstablishmentSegment)
        ).toBe('Estabelecimento');
    });

    it('should accept HTTPS images', () => {

        expect(
            component.imageUrl('https://example.com/image.png')
        ).toBe('https://example.com/image.png');
    });

    it.each([
        null,
        '',
        'invalid',
        'http://example.com/image.png',
        'https://user@example.com/image.png',
        'https://user:pass@example.com/image.png',
        'https://example.com/image.png#fragment'
    ])('should reject unsafe image URL %s', value => {

        expect(component.imageUrl(value)).toBeNull();
    });
});
