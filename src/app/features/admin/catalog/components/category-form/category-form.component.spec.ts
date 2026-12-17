import { signal } from '@angular/core';

import { AuthService } from '../../../../../core/auth/services/auth';

import {
    TenantPermissionService
} from '../../../../../core/auth/services/tenant-permission.service';

import {
    TENANT_PERMISSIONS,
    TenantPermissionCode
} from '../../../../../core/auth/constants/tenant-permissions.constants';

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

    const READ = TENANT_PERMISSIONS.SERVICES_READ;
    const MANAGE = TENANT_PERMISSIONS.SERVICES_MANAGE;

    const initialUser = {
        userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        context: 'TENANT',
        role: 'TENANT_OWNER'
    };

    const currentUser = signal<typeof initialUser | null>(initialUser);
    const authenticated = signal(true);
    const busy = signal(false);
    const generation = signal(1);
    const permissionReady = signal(true);
    const granted = signal<readonly TenantPermissionCode[]>([READ, MANAGE]);

    const auth = {
        user: (_context: string) => currentUser(),
        isAuthenticated: (_context: string) => authenticated(),
        busy: (_context: string) => busy(),
        generation: (_context: string) => generation()
    };

    const permissions = {
        ready: () => permissionReady(),
        hasAllPermissions: (required: readonly TenantPermissionCode[]) =>
            required.every(permission => granted().includes(permission))
    };

    beforeEach(async () => {

        currentUser.set({ ...initialUser });
        authenticated.set(true);
        busy.set(false);
        generation.set(1);
        permissionReady.set(true);
        granted.set([READ, MANAGE]);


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
                { provide: AuthService, useValue: auth },
                { provide: TenantPermissionService, useValue: permissions },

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

    it('should deny direct form access with read permission only', () => {
        granted.set([READ]);
        route.snapshot.paramMap = convertToParamMap({ id });
        fixture.detectChanges();
        const host: HTMLElement = fixture.nativeElement;
        expect(component.canRead()).toBe(true);
        expect(component.canManage()).toBe(false);
        expect(host.querySelector('form')).toBeNull();
        expect(host.querySelector('button')).not.toBeNull();
        expect(categoryService.get).not.toHaveBeenCalled();
    });

    it('should deny direct creation with management permission only', () => {
        granted.set([MANAGE]);
        fixture.detectChanges();
        fillValidForm();
        component.save();
        expect(categoryService.create).not.toHaveBeenCalled();
        expect(categoryService.update).not.toHaveBeenCalled();
        expect(component.canManage()).toBe(false);
    });

    it('should block save after management permission is revoked', () => {
        fixture.detectChanges();
        fillValidForm();
        granted.set([READ]);
        component.save();
        expect(categoryService.create).not.toHaveBeenCalled();
        expect(categoryService.update).not.toHaveBeenCalled();
        fixture.detectChanges();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelector('button[type="submit"]')).toBeNull();
    });

    it('should block update after management permission is revoked', () => {
        route.snapshot.paramMap = convertToParamMap({ id });
        fixture.detectChanges();
        granted.set([READ]);
        component.save();
        expect(categoryService.create).not.toHaveBeenCalled();
        expect(categoryService.update).not.toHaveBeenCalled();
    });

    it('should block save while permissions are unavailable', () => {
        fixture.detectChanges();
        fillValidForm();
        permissionReady.set(false);
        component.save();
        expect(categoryService.create).not.toHaveBeenCalled();
        expect(categoryService.update).not.toHaveBeenCalled();
    });

    it('should block save while authentication is busy', () => {
        fixture.detectChanges();
        fillValidForm();
        busy.set(true);
        component.save();
        expect(categoryService.create).not.toHaveBeenCalled();
        expect(categoryService.update).not.toHaveBeenCalled();
    });

    it('should block save after tenant session generation changes', () => {
        fixture.detectChanges();
        fillValidForm();
        generation.update(value => value + 1);
        component.save();
        expect(categoryService.create).not.toHaveBeenCalled();
        expect(categoryService.update).not.toHaveBeenCalled();
    });

    it('should ignore a pending load from a replaced tenant session', () => {
        route.snapshot.paramMap = convertToParamMap({ id });
        const response = new Subject<ServiceCategory>();
        categoryService.get.mockReturnValue(response);
        fixture.detectChanges();
        generation.update(value => value + 1);
        response.next(category);
        response.complete();
        expect(component.ready()).toBe(false);
        expect(component.form.controls.name.value).toBe('');
        expect(component.loading()).toBe(false);
    });

    it('should not navigate on a save response from a replaced session', () => {
        const response = new Subject<ServiceCategory>();
        categoryService.create.mockReturnValue(response);
        fixture.detectChanges();
        fillValidForm();
        component.save();
        generation.update(value => value + 1);
        response.next(category);
        response.complete();
        expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
        expect(component.saving()).toBe(false);
    });

    it('should preserve cancel navigation after permission revocation', () => {
        fixture.detectChanges();
        granted.set([READ]);
        component.cancel();
        expect(TestBed.inject(Router).navigate)
            .toHaveBeenCalledWith(['/admin/catalog/categories']);
    });
});
