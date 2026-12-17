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
    ServiceFormComponent
} from './service-form.component';

import {
    ServiceCategory
} from '../../models/service-category.model';

import {
    SpaService
} from '../../models/spa-service.model';

import {
    SpaServiceService
} from '../../services/spa-service.service';

import {
    ServiceCategoryService
} from '../../services/service-category.service';

describe('ServiceFormComponent', () => {

    let fixture: ComponentFixture<ServiceFormComponent>;

    let component: ServiceFormComponent;

    const id =
        '11111111-1111-4111-8111-111111111111';

    const categoryId =
        '22222222-2222-4222-8222-222222222222';

    const inactiveCategoryId =
        '33333333-3333-4333-8333-333333333333';

    const category: ServiceCategory = {

        id: categoryId,

        name: 'Massagens',

        description: null,

        active: true,

        createdAt: '2026-12-15T12:00:00Z',

        updatedAt: '2026-12-15T12:00:00Z'
    };

    const inactiveCategory: ServiceCategory = {

        ...category,

        id: inactiveCategoryId,

        name: 'Estética',

        active: false
    };

    const service: SpaService = {

        id,

        categoryId,

        name: 'Massagem Relaxante',

        description: 'Atendimento terapêutico',

        durationMinutes: 60,

        bufferBeforeMinutes: 5,

        bufferAfterMinutes: 10,

        price: 180,

        status: 'ACTIVE',

        publicVisible: true,

        createdAt: '2026-12-15T12:00:00Z',

        updatedAt: '2026-12-15T12:00:00Z'
    };

    const serviceApi = {

        get: vi.fn(),

        create: vi.fn(),

        update: vi.fn()
    };

    const categoryApi = {

        list: vi.fn()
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

        categoryApi.list.mockReturnValue(

            of([
                category,
                inactiveCategory
            ])
        );

        serviceApi.get.mockReturnValue(of(service));

        serviceApi.create.mockReturnValue(of(service));

        serviceApi.update.mockReturnValue(of(service));

        await TestBed.configureTestingModule({

            declarations: [
                ServiceFormComponent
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
                    provide: SpaServiceService,
                    useValue: serviceApi
                },

                {
                    provide: ServiceCategoryService,
                    useValue: categoryApi
                }
            ]

        }).compileComponents();

        vi.spyOn(

            TestBed.inject(Router),

            'navigate'

        ).mockResolvedValue(true);

        fixture = TestBed.createComponent(
            ServiceFormComponent
        );

        component = fixture.componentInstance;
    });

    function fillValidForm(): void {

        component.form.setValue({

            categoryId,

            name: ' Massagem Relaxante ',

            description: ' Atendimento terapêutico ',

            durationMinutes: 60,

            bufferBeforeMinutes: 5,

            bufferAfterMinutes: 10,

            price: 180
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

        expect(serviceApi.get)
            .not.toHaveBeenCalled();
    });

    it('should expose only active categories', () => {

        fixture.detectChanges();

        expect(component.activeCategories())
            .toEqual([category]);
    });

    it('should automatically select the only active category', () => {

        fixture.detectChanges();

        expect(component.form.controls.categoryId.value)
            .toBe(categoryId);
    });

    it('should initialize editing mode', () => {

        route.snapshot.paramMap =
            convertToParamMap({ id });

        fixture.detectChanges();

        expect(component.editing()).toBe(true);

        expect(serviceApi.get)
            .toHaveBeenCalledWith(id);

        expect(component.form.controls.name.value)
            .toBe(service.name);

        expect(component.form.controls.price.value)
            .toBe(180);
    });

    it('should reject invalid service identifiers', () => {

        route.snapshot.paramMap =
            convertToParamMap({ id: 'invalid' });

        fixture.detectChanges();

        expect(component.ready()).toBe(false);

        expect(component.error()).toBeTruthy();

        expect(serviceApi.get)
            .not.toHaveBeenCalled();
    });

    it('should calculate total schedule occupation', () => {

        fixture.detectChanges();

        fillValidForm();

        expect(component.totalDuration()).toBe(75);
    });

    it('should reject blank names', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.name.setValue('   ');

        expect(component.form.invalid).toBe(true);
    });

    it('should reject invalid category identifiers', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.categoryId.setValue(
            'invalid'
        );

        expect(component.form.invalid).toBe(true);
    });

    it('should reject inactive categories on submission', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.categoryId.setValue(
            inactiveCategoryId
        );

        component.save();

        expect(serviceApi.create)
            .not.toHaveBeenCalled();

        expect(component.error())
            .toContain('categoria ativa');
    });

    it('should reject categories outside the loaded catalog', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.categoryId.setValue(

            '44444444-4444-4444-8444-444444444444'
        );

        component.save();

        expect(serviceApi.create)
            .not.toHaveBeenCalled();
    });

    it('should reject zero duration', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.durationMinutes
            .setValue(0);

        expect(component.form.invalid).toBe(true);
    });

    it('should reject fractional duration', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.durationMinutes
            .setValue(30.5);

        expect(component.form.invalid).toBe(true);
    });

    it('should reject negative preparation buffers', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.bufferBeforeMinutes
            .setValue(-1);

        expect(component.form.invalid).toBe(true);
    });

    it('should reject negative cleanup buffers', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.bufferAfterMinutes
            .setValue(-1);

        expect(component.form.invalid).toBe(true);
    });

    it('should reject negative prices', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.price.setValue(-180);

        expect(component.form.invalid).toBe(true);
    });

    it('should reject prices with excessive decimal places', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.price.setValue(
            180.123
        );

        expect(component.form.invalid).toBe(true);
    });

    it('should not submit an invalid form', () => {

        fixture.detectChanges();

        component.save();

        expect(serviceApi.create)
            .not.toHaveBeenCalled();
    });

    it('should create a service with normalized data', () => {

        fixture.detectChanges();

        fillValidForm();

        component.save();

        expect(serviceApi.create)
            .toHaveBeenCalledWith({

                categoryId,

                name: 'Massagem Relaxante',

                description: 'Atendimento terapêutico',

                durationMinutes: 60,

                bufferBeforeMinutes: 5,

                bufferAfterMinutes: 10,

                price: 180
            });
    });

    it('should normalize empty descriptions', () => {

        fixture.detectChanges();

        fillValidForm();

        component.form.controls.description.setValue(
            '   '
        );

        component.save();

        expect(serviceApi.create)
            .toHaveBeenCalledWith(

                expect.objectContaining({

                    description: null
                })
            );
    });

    it('should update an existing service', () => {

        route.snapshot.paramMap =
            convertToParamMap({ id });

        fixture.detectChanges();

        component.form.controls.price.setValue(200);

        component.save();

        expect(serviceApi.update)
            .toHaveBeenCalledWith(

                id,

                expect.objectContaining({

                    price: 200
                })
            );

        expect(serviceApi.create)
            .not.toHaveBeenCalled();
    });

    it('should navigate after successful submission', () => {

        fixture.detectChanges();

        fillValidForm();

        component.save();

        expect(TestBed.inject(Router).navigate)
            .toHaveBeenCalledWith([

                '/admin/catalog/services'
            ]);
    });

    it('should prevent duplicated submissions', () => {

        const response = new Subject<SpaService>();

        serviceApi.create.mockReturnValue(response);

        fixture.detectChanges();

        fillValidForm();

        component.save();

        component.save();

        expect(serviceApi.create)
            .toHaveBeenCalledTimes(1);

        expect(component.saving()).toBe(true);

        expect(component.form.disabled).toBe(true);

        response.next(service);

        response.complete();

        expect(component.saving()).toBe(false);
    });

    it('should restore the form after submission failure', () => {

        serviceApi.create.mockReturnValue(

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
    });

    it('should handle category loading failures', () => {

        categoryApi.list.mockReturnValue(

            throwError(() => new HttpErrorResponse({

                status: 500
            }))
        );

        fixture.detectChanges();

        expect(component.ready()).toBe(false);

        expect(component.loading()).toBe(false);

        expect(component.error()).toBeTruthy();
    });

    it('should handle service loading failures', () => {

        route.snapshot.paramMap =
            convertToParamMap({ id });

        serviceApi.get.mockReturnValue(

            throwError(() => new HttpErrorResponse({

                status: 404
            }))
        );

        fixture.detectChanges();

        expect(component.ready()).toBe(false);

        expect(component.error()).toBeTruthy();
    });

    it('should not submit without an active category', () => {

        categoryApi.list.mockReturnValue(

            of([inactiveCategory])
        );

        fixture.detectChanges();

        fillValidForm();

        component.save();

        expect(component.activeCategories())
            .toEqual([]);

        expect(serviceApi.create)
            .not.toHaveBeenCalled();
    });

    it('should navigate when cancelling', () => {

        fixture.detectChanges();

        component.cancel();

        expect(TestBed.inject(Router).navigate)
            .toHaveBeenCalledWith([

                '/admin/catalog/services'
            ]);
    });

    it('should not cancel while saving', () => {

        const response = new Subject<SpaService>();

        serviceApi.create.mockReturnValue(response);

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
        expect(serviceApi.get).not.toHaveBeenCalled();
        expect(categoryApi.list).not.toHaveBeenCalled();
    });

    it('should deny direct creation with management permission only', () => {
        granted.set([MANAGE]);
        fixture.detectChanges();
        fillValidForm();
        component.save();
        expect(serviceApi.create).not.toHaveBeenCalled();
        expect(serviceApi.update).not.toHaveBeenCalled();
        expect(component.canManage()).toBe(false);
    });

    it('should block save after management permission is revoked', () => {
        fixture.detectChanges();
        fillValidForm();
        granted.set([READ]);
        component.save();
        expect(serviceApi.create).not.toHaveBeenCalled();
        expect(serviceApi.update).not.toHaveBeenCalled();
        fixture.detectChanges();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelector('button[type="submit"]')).toBeNull();
    });

    it('should block update after management permission is revoked', () => {
        route.snapshot.paramMap = convertToParamMap({ id });
        fixture.detectChanges();
        granted.set([READ]);
        component.save();
        expect(serviceApi.create).not.toHaveBeenCalled();
        expect(serviceApi.update).not.toHaveBeenCalled();
    });

    it('should block save while permissions are unavailable', () => {
        fixture.detectChanges();
        fillValidForm();
        permissionReady.set(false);
        component.save();
        expect(serviceApi.create).not.toHaveBeenCalled();
        expect(serviceApi.update).not.toHaveBeenCalled();
    });

    it('should block save while authentication is busy', () => {
        fixture.detectChanges();
        fillValidForm();
        busy.set(true);
        component.save();
        expect(serviceApi.create).not.toHaveBeenCalled();
        expect(serviceApi.update).not.toHaveBeenCalled();
    });

    it('should block save after tenant session generation changes', () => {
        fixture.detectChanges();
        fillValidForm();
        generation.update(value => value + 1);
        component.save();
        expect(serviceApi.create).not.toHaveBeenCalled();
        expect(serviceApi.update).not.toHaveBeenCalled();
    });

    it('should ignore a pending load from a replaced tenant session', () => {
        route.snapshot.paramMap = convertToParamMap({ id });
        const response = new Subject<SpaService>();
        serviceApi.get.mockReturnValue(response);
        categoryApi.list.mockReturnValue(of([category]));
        fixture.detectChanges();
        generation.update(value => value + 1);
        response.next(service);
        response.complete();
        expect(component.ready()).toBe(false);
        expect(component.form.controls.name.value).toBe('');
        expect(component.loading()).toBe(false);
    });

    it('should not navigate on a save response from a replaced session', () => {
        const response = new Subject<SpaService>();
        serviceApi.create.mockReturnValue(response);
        fixture.detectChanges();
        fillValidForm();
        component.save();
        generation.update(value => value + 1);
        response.next(service);
        response.complete();
        expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
        expect(component.saving()).toBe(false);
    });

    it('should preserve cancel navigation after permission revocation', () => {
        fixture.detectChanges();
        granted.set([READ]);
        component.cancel();
        expect(TestBed.inject(Router).navigate)
            .toHaveBeenCalledWith(['/admin/catalog/services']);
    });
});
