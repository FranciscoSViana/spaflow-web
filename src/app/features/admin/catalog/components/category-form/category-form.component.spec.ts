import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    ReactiveFormsModule
} from '@angular/forms';

import {
    ActivatedRoute,
    Router,
    convertToParamMap,
    provideRouter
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
    CategoryFormComponent
} from './category-form.component';

import {
    ServiceCategory
} from '../../models/service-category.model';

import {
    ServiceCategoryService
} from '../../services/service-category.service';

describe('CategoryFormComponent', () => {

    let fixture: ComponentFixture<CategoryFormComponent>;

    let component: CategoryFormComponent;

    const id =
        '11111111-1111-4111-8111-111111111111';

    const category: ServiceCategory = {

        id,

        name: 'Massagens',

        description: 'Tratamentos terapêuticos',

        active: true,

        createdAt: '2026-12-15T12:00:00Z',

        updatedAt: '2026-12-15T12:00:00Z'
    };

    const categoryService = {

        get: vi.fn(),

        create: vi.fn(),

        update: vi.fn()
    };

    const route = {

        snapshot: {

            paramMap: convertToParamMap({})
        }
    };

    beforeEach(async () => {

        vi.resetAllMocks();

        route.snapshot.paramMap =
            convertToParamMap({});

        categoryService.get.mockReturnValue(
            of(category)
        );

        categoryService.create.mockReturnValue(
            of(category)
        );

        categoryService.update.mockReturnValue(
            of(category)
        );

        await TestBed.configureTestingModule({

            declarations: [
                CategoryFormComponent
            ],

            imports: [
                ReactiveFormsModule
            ],

            providers: [

                provideRouter([]),

                {
                    provide: ActivatedRoute,
                    useValue: route
                },

                {
                    provide: ServiceCategoryService,
                    useValue: categoryService
                }
            ]

        }).compileComponents();

        vi.spyOn(

            TestBed.inject(Router),

            'navigate'

        ).mockResolvedValue(true);

        fixture = TestBed.createComponent(
            CategoryFormComponent
        );

        component = fixture.componentInstance;
    });

    function fillValidForm(): void {

        component.form.setValue({

            name: ' Massagens ',

            description: ' Tratamentos terapêuticos '
        });
    }

    it('should create the component', () => {

        fixture.detectChanges();

        expect(component).toBeTruthy();
    });

    it('should initialize creation mode', () => {

        fixture.detectChanges();

        expect(component.editing()).toBe(false);

        expect(component.ready()).toBe(true);

        expect(categoryService.get)
            .not.toHaveBeenCalled();
    });

    it('should initialize editing mode', () => {

        route.snapshot.paramMap =
            convertToParamMap({ id });

        fixture.detectChanges();

        expect(component.editing()).toBe(true);

        expect(component.categoryId()).toBe(id);

        expect(categoryService.get)
            .toHaveBeenCalledWith(id);
    });

    it('should populate the form when editing', () => {

        route.snapshot.paramMap =
            convertToParamMap({ id });

        fixture.detectChanges();

        expect(component.form.getRawValue()).toEqual({

            name: category.name,

            description: category.description
        });
    });

    it('should reject an invalid route identifier', () => {

        route.snapshot.paramMap =
            convertToParamMap({ id: 'invalid' });

        fixture.detectChanges();

        expect(component.ready()).toBe(false);

        expect(component.error()).toBeTruthy();

        expect(categoryService.get)
            .not.toHaveBeenCalled();
    });

    it('should reject an empty name', () => {

        fixture.detectChanges();

        component.form.controls.name.setValue('');

        expect(component.form.invalid).toBe(true);
    });

    it('should reject whitespace-only names', () => {

        fixture.detectChanges();

        component.form.controls.name.setValue('   ');

        expect(component.form.invalid).toBe(true);
    });

    it('should reject names exceeding maximum length', () => {

        fixture.detectChanges();

        component.form.controls.name.setValue(
            'a'.repeat(101)
        );

        expect(component.form.invalid).toBe(true);
    });

    it('should reject descriptions exceeding maximum length', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.description.setValue(
            'a'.repeat(501)
        );

        expect(component.form.invalid).toBe(true);
    });

    it('should not submit an invalid form', () => {

        fixture.detectChanges();

        component.save();

        expect(categoryService.create)
            .not.toHaveBeenCalled();

        expect(component.form.controls.name.touched)
            .toBe(true);
    });

    it('should create a category using normalized data', () => {

        fixture.detectChanges();

        fillValidForm();

        component.save();

        expect(categoryService.create)
            .toHaveBeenCalledWith({

                name: 'Massagens',

                description: 'Tratamentos terapêuticos'
            });
    });

    it('should normalize an empty description to null', () => {

        fixture.detectChanges();

        component.form.setValue({

            name: 'Massagens',

            description: '   '
        });

        component.save();

        expect(categoryService.create)
            .toHaveBeenCalledWith({

                name: 'Massagens',

                description: null
            });
    });

    it('should update an existing category', () => {

        route.snapshot.paramMap =
            convertToParamMap({ id });

        fixture.detectChanges();

        component.form.controls.name.setValue(
            'Tratamentos Corporais'
        );

        component.save();

        expect(categoryService.update)
            .toHaveBeenCalledWith(

                id,

                {
                    name: 'Tratamentos Corporais',

                    description: category.description
                }
            );

        expect(categoryService.create)
            .not.toHaveBeenCalled();
    });

    it('should navigate after successful creation', () => {

        fixture.detectChanges();

        fillValidForm();

        component.save();

        expect(TestBed.inject(Router).navigate)
            .toHaveBeenCalledWith([

                '/admin/catalog/categories'
            ]);
    });

    it('should prevent duplicated submissions', () => {

        const response = new Subject<ServiceCategory>();

        categoryService.create.mockReturnValue(
            response
        );

        fixture.detectChanges();

        fillValidForm();

        component.save();

        component.save();

        expect(categoryService.create)
            .toHaveBeenCalledTimes(1);

        expect(component.saving()).toBe(true);

        expect(component.form.disabled).toBe(true);

        response.next(category);

        response.complete();

        expect(component.saving()).toBe(false);
    });

    it('should restore the form after submission failure', () => {

        categoryService.create.mockReturnValue(

            throwError(() => new HttpErrorResponse({

                status: 409
            }))
        );

        fixture.detectChanges();

        fillValidForm();

        component.save();

        expect(component.error()).toContain('conflito');

        expect(component.form.enabled).toBe(true);

        expect(component.saving()).toBe(false);

        expect(TestBed.inject(Router).navigate)
            .not.toHaveBeenCalled();
    });

    it('should handle category loading failures', () => {

        route.snapshot.paramMap =
            convertToParamMap({ id });

        categoryService.get.mockReturnValue(

            throwError(() => new HttpErrorResponse({

                status: 404
            }))
        );

        fixture.detectChanges();

        expect(component.ready()).toBe(false);

        expect(component.loading()).toBe(false);

        expect(component.error()).toBeTruthy();
    });

    it('should not save while loading', () => {

        route.snapshot.paramMap =
            convertToParamMap({ id });

        const response = new Subject<ServiceCategory>();

        categoryService.get.mockReturnValue(response);

        fixture.detectChanges();

        component.save();

        expect(categoryService.update)
            .not.toHaveBeenCalled();

        response.complete();
    });

    it('should navigate when cancelling', () => {

        fixture.detectChanges();

        component.cancel();

        expect(TestBed.inject(Router).navigate)
            .toHaveBeenCalledWith([

                '/admin/catalog/categories'
            ]);
    });

    it('should not cancel while saving', () => {

        const response = new Subject<ServiceCategory>();

        categoryService.create.mockReturnValue(response);

        fixture.detectChanges();

        fillValidForm();

        component.save();

        component.cancel();

        expect(TestBed.inject(Router).navigate)
            .not.toHaveBeenCalled();

        response.complete();
    });
});
