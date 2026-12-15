import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    provideRouter,
    RouterModule
} from '@angular/router';

import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    Subject,
    of,
    throwError
} from 'rxjs';

import {
    CategoryListComponent
} from './category-list.component';

import {
    ServiceCategory
} from '../../models/service-category.model';

import {
    ServiceCategoryService
} from '../../services/service-category.service';

describe('CategoryListComponent', () => {

    let fixture: ComponentFixture<CategoryListComponent>;

    let component: CategoryListComponent;

    const activeCategory: ServiceCategory = {

        id: '11111111-1111-4111-8111-111111111111',

        name: 'Massagens',

        description: 'Tratamentos terapêuticos',

        active: true,

        createdAt: '2026-12-15T12:00:00Z',

        updatedAt: '2026-12-15T12:00:00Z'
    };

    const inactiveCategory: ServiceCategory = {

        ...activeCategory,

        id: '22222222-2222-4222-8222-222222222222',

        name: 'Estética facial',

        description: null,

        active: false
    };

    const categoryService = {

        list: vi.fn(),

        changeStatus: vi.fn()
    };

    beforeEach(async () => {

        vi.resetAllMocks();

        categoryService.list.mockReturnValue(

            of([
                activeCategory,
                inactiveCategory
            ])
        );

        await TestBed.configureTestingModule({

            declarations: [
                CategoryListComponent
            ],

            imports: [
                RouterModule
            ],

            providers: [

                provideRouter([]),

                {
                    provide: ServiceCategoryService,
                    useValue: categoryService
                }
            ]

        }).compileComponents();

        fixture = TestBed.createComponent(
            CategoryListComponent
        );

        component = fixture.componentInstance;
    });

    it('should create the component', () => {

        fixture.detectChanges();

        expect(component).toBeTruthy();
    });

    it('should load categories on initialization', () => {

        fixture.detectChanges();

        expect(categoryService.list)
            .toHaveBeenCalledTimes(1);

        expect(component.categories()).toEqual([
            activeCategory,
            inactiveCategory
        ]);
    });

    it('should calculate category totals', () => {

        fixture.detectChanges();

        expect(component.totalCategories()).toBe(2);

        expect(component.activeCategories()).toBe(1);

        expect(component.inactiveCategories()).toBe(1);
    });

    it('should filter categories by name', () => {

        fixture.detectChanges();

        component.updateSearch('massagens');

        expect(component.filteredCategories())
            .toEqual([activeCategory]);
    });

    it('should filter categories by description', () => {

        fixture.detectChanges();

        component.updateSearch('terapêuticos');

        expect(component.filteredCategories())
            .toEqual([activeCategory]);
    });

    it('should normalize search text', () => {

        fixture.detectChanges();

        component.updateSearch(' MASSAGENS ');

        expect(component.filteredCategories())
            .toEqual([activeCategory]);
    });

    it('should filter active categories', () => {

        fixture.detectChanges();

        component.updateStatus('ACTIVE');

        expect(component.filteredCategories())
            .toEqual([activeCategory]);
    });

    it('should filter inactive categories', () => {

        fixture.detectChanges();

        component.updateStatus('INACTIVE');

        expect(component.filteredCategories())
            .toEqual([inactiveCategory]);
    });

    it('should ignore invalid status filters', () => {

        fixture.detectChanges();

        component.updateStatus('INVALID');

        expect(component.statusFilter()).toBe('ALL');
    });

    it('should combine search and status filters', () => {

        fixture.detectChanges();

        component.updateSearch('Massagens');

        component.updateStatus('INACTIVE');

        expect(component.filteredCategories())
            .toEqual([]);
    });

    it('should clear filters', () => {

        fixture.detectChanges();

        component.updateSearch('Massagens');

        component.updateStatus('ACTIVE');

        component.clearFilters();

        expect(component.search()).toBe('');

        expect(component.statusFilter()).toBe('ALL');

        expect(component.filteredCategories().length)
            .toBe(2);
    });

    it('should handle empty category lists', () => {

        categoryService.list.mockReturnValue(of([]));

        fixture.detectChanges();

        expect(component.totalCategories()).toBe(0);

        expect(component.filteredCategories())
            .toEqual([]);
    });

    it('should indicate loading while request is pending', () => {

        const response =
            new Subject<readonly ServiceCategory[]>();

        categoryService.list.mockReturnValue(response);

        fixture.detectChanges();

        expect(component.loading()).toBe(true);

        response.next([activeCategory]);

        response.complete();

        expect(component.loading()).toBe(false);
    });

    it('should prevent duplicated list requests', () => {

        const response =
            new Subject<readonly ServiceCategory[]>();

        categoryService.list.mockReturnValue(response);

        fixture.detectChanges();

        component.load();

        component.load();

        expect(categoryService.list)
            .toHaveBeenCalledTimes(1);

        response.complete();
    });

    it('should handle list failures', () => {

        categoryService.list.mockReturnValue(

            throwError(() => new HttpErrorResponse({

                status: 500
            }))
        );

        fixture.detectChanges();

        expect(component.error()).toBeTruthy();

        expect(component.loading()).toBe(false);

        expect(component.categories()).toEqual([]);
    });

    it('should request status confirmation', () => {

        fixture.detectChanges();

        component.requestStatusChange(activeCategory);

        expect(component.selectedCategory())
            .toEqual(activeCategory);

        expect(categoryService.changeStatus)
            .not.toHaveBeenCalled();
    });

    it('should cancel status confirmation', () => {

        fixture.detectChanges();

        component.requestStatusChange(activeCategory);

        component.cancelStatusChange();

        expect(component.selectedCategory()).toBeNull();

        expect(categoryService.changeStatus)
            .not.toHaveBeenCalled();
    });

    it('should deactivate a category', () => {

        const updated: ServiceCategory = {

            ...activeCategory,

            active: false
        };

        categoryService.changeStatus.mockReturnValue(
            of(updated)
        );

        fixture.detectChanges();

        component.requestStatusChange(activeCategory);

        component.confirmStatusChange();

        expect(categoryService.changeStatus)
            .toHaveBeenCalledWith(

                activeCategory.id,

                { active: false }
            );

        expect(component.activeCategories()).toBe(0);

        expect(component.inactiveCategories()).toBe(2);

        expect(component.success()).toBeTruthy();
    });

    it('should activate a category', () => {

        categoryService.changeStatus.mockReturnValue(

            of({
                ...inactiveCategory,
                active: true
            })
        );

        fixture.detectChanges();

        component.requestStatusChange(inactiveCategory);

        component.confirmStatusChange();

        expect(categoryService.changeStatus)
            .toHaveBeenCalledWith(

                inactiveCategory.id,

                { active: true }
            );

        expect(component.activeCategories()).toBe(2);
    });

    it('should prevent duplicated mutations', () => {

        const response = new Subject<ServiceCategory>();

        categoryService.changeStatus.mockReturnValue(
            response
        );

        fixture.detectChanges();

        component.requestStatusChange(activeCategory);

        component.confirmStatusChange();

        component.confirmStatusChange();

        expect(categoryService.changeStatus)
            .toHaveBeenCalledTimes(1);

        expect(component.mutating()).toBe(true);

        response.complete();

        expect(component.mutating()).toBe(false);
    });

    it('should preserve category state after mutation failure', () => {

        categoryService.changeStatus.mockReturnValue(

            throwError(() => new HttpErrorResponse({

                status: 409
            }))
        );

        fixture.detectChanges();

        component.requestStatusChange(activeCategory);

        component.confirmStatusChange();

        expect(component.categories()[0].active)
            .toBe(true);

        expect(component.error()).toContain('conflito');

        expect(component.mutating()).toBe(false);

        expect(component.selectedCategory()).toBeNull();
    });

    it('should not mutate without confirmation', () => {

        fixture.detectChanges();

        component.confirmStatusChange();

        expect(categoryService.changeStatus)
            .not.toHaveBeenCalled();
    });
});
