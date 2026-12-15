import {
    CommonModule
} from '@angular/common';

import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    provideRouter,
    RouterModule
} from '@angular/router';

import {
    of,
    Subject,
    throwError
} from 'rxjs';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    ProfessionalListComponent
} from './professional-list.component';

import {
    ProfessionalService
} from '../../services/professional.service';

import {
    Professional
} from '../../models/professional.model';

import {
    ProfessionalPage
} from '../../models/professional-page.model';

describe('ProfessionalListComponent', () => {

    let fixture:
        ComponentFixture<ProfessionalListComponent>;

    let component: ProfessionalListComponent;

    const professional: Professional = {

        id: '11111111-1111-4111-8111-111111111111',

        fullName: 'Ana Oliveira',

        email: null,

        phone: null,

        biography: null,

        status: 'ACTIVE',

        publicVisible: true,

        createdAt: '2026-12-15T10:00:00Z',

        updatedAt: '2026-12-15T10:00:00Z'
    };

    const page: ProfessionalPage = {

        content: [professional],

        totalElements: 1,

        totalPages: 1,

        number: 0,

        size: 20,

        numberOfElements: 1,

        first: true,

        last: true,

        empty: false
    };

    const api = {

        list: vi.fn(),

        changeStatus: vi.fn(),

        changeVisibility: vi.fn()
    };

    beforeEach(async () => {

        vi.resetAllMocks();

        api.list.mockReturnValue(of(page));

        await TestBed.configureTestingModule({

            declarations: [
                ProfessionalListComponent
            ],

            imports: [
                CommonModule,
                RouterModule
            ],

            providers: [

                provideRouter([]),

                {
                    provide: ProfessionalService,
                    useValue: api
                }
            ]

        }).compileComponents();

        fixture = TestBed.createComponent(
            ProfessionalListComponent
        );

        component = fixture.componentInstance;
    });

    function initialize(): void {

        fixture.detectChanges();
    }

    it('loads initial page', () => {

        initialize();

        expect(api.list).toHaveBeenCalledWith({

            page: 0,

            size: 20
        });

        expect(component.totalElements())
            .toBe(1);
    });

    it('renders professional name', () => {

        initialize();

        expect(fixture.nativeElement.textContent)
            .toContain('Ana Oliveira');
    });

    it('filters current page by name', () => {

        initialize();

        component.updateSearch('ana');

        expect(component.filteredProfessionals())
            .toEqual([professional]);

        component.updateSearch('unknown');

        expect(component.filteredProfessionals())
            .toEqual([]);
    });

    it('filters by status', () => {

        initialize();

        component.updateStatus('INACTIVE');

        expect(component.filteredProfessionals())
            .toEqual([]);

        component.clearFilters();

        expect(component.filteredProfessionals())
            .toEqual([professional]);
    });

    it('does not navigate before first page', () => {

        initialize();

        component.previousPage();

        expect(api.list)
            .toHaveBeenCalledTimes(1);
    });

    it('does not navigate after last page', () => {

        initialize();

        component.nextPage();

        expect(api.list)
            .toHaveBeenCalledTimes(1);
    });

    it('prevents duplicated list requests', () => {

        const pending =
            new Subject<ProfessionalPage>();

        api.list.mockReturnValue(pending);

        initialize();

        component.load();

        expect(api.list)
            .toHaveBeenCalledTimes(1);

        pending.next(page);

        pending.complete();

        expect(component.loading())
            .toBe(false);
    });

    it('changes professional status', () => {

        initialize();

        api.changeStatus.mockReturnValue(of({

            ...professional,

            status: 'INACTIVE'
        }));

        component.requestMutation(
            professional,
            'STATUS'
        );

        component.confirmMutation();

        expect(api.changeStatus)
            .toHaveBeenCalledWith(
                professional.id,
                { status: 'INACTIVE' }
            );

        expect(component.professionals()[0].status)
            .toBe('INACTIVE');
    });

    it('changes public visibility', () => {

        initialize();

        api.changeVisibility.mockReturnValue(of({

            ...professional,

            publicVisible: false
        }));

        component.requestMutation(
            professional,
            'VISIBILITY'
        );

        component.confirmMutation();

        expect(api.changeVisibility)
            .toHaveBeenCalledWith(
                professional.id,
                { publicVisible: false }
            );

        expect(
            component.professionals()[0].publicVisible
        ).toBe(false);
    });

    it('cancels mutation', () => {

        initialize();

        component.requestMutation(
            professional,
            'STATUS'
        );

        component.cancelMutation();

        component.confirmMutation();

        expect(api.changeStatus)
            .not.toHaveBeenCalled();
    });

    it('prevents duplicate mutations', () => {

        initialize();

        const pending =
            new Subject<Professional>();

        api.changeStatus.mockReturnValue(pending);

        component.requestMutation(
            professional,
            'STATUS'
        );

        component.confirmMutation();

        component.confirmMutation();

        expect(api.changeStatus)
            .toHaveBeenCalledTimes(1);

        pending.complete();
    });

    it('handles list failure', () => {

        api.list.mockReturnValue(
            throwError(() => new Error('Failure'))
        );

        initialize();

        expect(component.error())
            .not.toBe('');

        expect(component.loading())
            .toBe(false);
    });

    it('preserves data after mutation failure', () => {

        initialize();

        api.changeStatus.mockReturnValue(
            throwError(() => new Error('Failure'))
        );

        component.requestMutation(
            professional,
            'STATUS'
        );

        component.confirmMutation();

        expect(component.professionals())
            .toEqual([professional]);

        expect(component.error())
            .not.toBe('');

        expect(component.mutating())
            .toBe(false);
    });
});
