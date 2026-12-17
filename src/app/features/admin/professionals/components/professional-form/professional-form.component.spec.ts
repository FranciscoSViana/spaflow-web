import { signal } from '@angular/core';
import { AuthService } from '../../../../../core/auth/services/auth';
import { TenantPermissionService } from '../../../../../core/auth/services/tenant-permission.service';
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
    ProfessionalFormComponent
} from './professional-form.component';

import {
    ProfessionalService
} from '../../services/professional.service';

import {
    Professional
} from '../../models/professional.model';

describe('ProfessionalFormComponent', () => {

    let fixture:
        ComponentFixture<ProfessionalFormComponent>;

    let component: ProfessionalFormComponent;

    let routeId: string | null;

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

    const api = {

        get: vi.fn(),

        create: vi.fn(),

        update: vi.fn()
    };

    const READ = TENANT_PERMISSIONS.PROFESSIONALS_READ;
    const MANAGE = TENANT_PERMISSIONS.PROFESSIONALS_MANAGE;
    const CATALOG_READ = TENANT_PERMISSIONS.SERVICES_READ;

    const initialUser = {
        userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        context: 'TENANT',
        role: 'TENANT_OWNER'
    };

    const currentUser =
        signal<typeof initialUser | null>(initialUser);

    const authenticated = signal(true);
    const authBusy = signal(false);
    const generation = signal(1);
    const permissionReady = signal(true);

    const granted =
        signal<readonly TenantPermissionCode[]>([
            READ,
            MANAGE,
            CATALOG_READ
        ]);

    const auth = {
        user: (_context: string) => currentUser(),
        isAuthenticated: (_context: string) => authenticated(),
        busy: (_context: string) => authBusy(),
        generation: (_context: string) => generation()
    };

    const permissions = {
        ready: () => permissionReady(),
        hasAllPermissions: (
            required: readonly TenantPermissionCode[]
        ) =>
            required.every(permission =>
                granted().includes(permission)
            )
    };

    beforeEach(async () => {

        currentUser.set({ ...initialUser });
        authenticated.set(true);
        authBusy.set(false);
        generation.set(1);
        permissionReady.set(true);
        granted.set([READ, MANAGE, CATALOG_READ]);


        vi.resetAllMocks();

        routeId = null;

        api.get.mockReturnValue(of(professional));

        api.create.mockReturnValue(of(professional));

        api.update.mockReturnValue(of(professional));

        await TestBed.configureTestingModule({

            declarations: [
                ProfessionalFormComponent
            ],

            imports: [
                ReactiveFormsModule
            ],

            providers: [
                { provide: AuthService, useValue: auth },
                { provide: TenantPermissionService, useValue: permissions },

                provideRouter([]),

                {
                    provide: ProfessionalService,
                    useValue: api
                },

                {
                    provide: ActivatedRoute,

                    useValue: {

                        get snapshot() {

                            return {

                                paramMap: convertToParamMap(

                                    routeId
                                        ? { id: routeId }
                                        : {}
                                )
                            };
                        }
                    }
                }
            ]

        }).compileComponents();

        vi.spyOn(
            TestBed.inject(Router),
            'navigate'
        ).mockResolvedValue(true);

        fixture = TestBed.createComponent(
            ProfessionalFormComponent
        );

        component = fixture.componentInstance;
    });

    function initialize(
        id: string | null = null
    ): void {

        routeId = id;

        fixture.detectChanges();
    }

    it('initializes create mode', () => {

        initialize();

        expect(component.editing()).toBe(false);

        expect(component.ready()).toBe(true);

        expect(api.get).not.toHaveBeenCalled();
    });

    it('loads professional in edit mode', () => {

        initialize(professional.id);

        expect(api.get)
            .toHaveBeenCalledWith(professional.id);

        expect(component.editing()).toBe(true);

        expect(component.form.controls.fullName.value)
            .toBe(professional.fullName);
    });

    it('rejects invalid route identifier', () => {

        initialize('invalid');

        expect(component.ready()).toBe(false);

        expect(component.error()).not.toBe('');

        expect(api.get).not.toHaveBeenCalled();
    });

    it('does not save invalid form', () => {

        initialize();

        component.save();

        expect(api.create).not.toHaveBeenCalled();

        expect(component.form.controls.fullName.touched)
            .toBe(true);
    });

    it('creates with normalized optional fields', () => {

        initialize();

        component.form.patchValue({

            fullName: '  Ana Oliveira  ',

            email: '',

            phone: '',

            biography: '   '
        });

        component.save();

        expect(api.create).toHaveBeenCalledWith({

            fullName: 'Ana Oliveira',

            email: null,

            phone: null,

            biography: null
        });
    });

    it('updates existing professional', () => {

        initialize(professional.id);

        component.form.controls.fullName
            .setValue('Ana Silva');

        component.save();

        expect(api.update).toHaveBeenCalledWith(

            professional.id,

            {

                fullName: 'Ana Silva',

                email: null,

                phone: null,

                biography: null
            }
        );
    });

    it('rejects invalid email', () => {

        initialize();

        component.form.patchValue({

            fullName: 'Ana Oliveira',

            email: 'invalid'
        });

        component.save();

        expect(api.create).not.toHaveBeenCalled();
    });

    it('prevents duplicate submissions', () => {

        initialize();

        const pending =
            new Subject<Professional>();

        api.create.mockReturnValue(pending);

        component.form.controls.fullName
            .setValue('Ana Oliveira');

        component.save();

        component.save();

        expect(api.create)
            .toHaveBeenCalledTimes(1);

        expect(component.form.disabled)
            .toBe(true);

        pending.complete();

        expect(component.form.enabled)
            .toBe(true);
    });

    it('handles save failure', () => {

        initialize();

        api.create.mockReturnValue(
            throwError(() => new Error('Failure'))
        );

        component.form.controls.fullName
            .setValue('Ana Oliveira');

        component.save();

        expect(component.error()).not.toBe('');

        expect(component.saving()).toBe(false);

        expect(component.form.enabled).toBe(true);
    });

    it('navigates back after saving', () => {

        initialize();

        component.form.controls.fullName
            .setValue('Ana Oliveira');

        component.save();

        expect(TestBed.inject(Router).navigate)
            .toHaveBeenCalledWith([
                '/admin/professionals'
            ]);
    });

    it('cancels form', () => {

        initialize();

        component.cancel();

        expect(TestBed.inject(Router).navigate)
            .toHaveBeenCalledWith([
                '/admin/professionals'
            ]);
    });


    it('denies create mode without management permission', () => {
        granted.set([READ]);
        initialize();
        component.form.controls.fullName.setValue('Ana Oliveira');
        component.save();
        expect(component.ready()).toBe(false);
        expect(api.create).not.toHaveBeenCalled();
        expect(fixture.nativeElement.querySelector('form')).toBeNull();
    });

    it('denies edit load without management permission', () => {
        granted.set([READ]);
        initialize(professional.id);
        component.load();
        expect(api.get).not.toHaveBeenCalled();
        expect(component.professionalId()).toBe(professional.id);
    });

    it('blocks direct update after management revocation', () => {
        initialize(professional.id);
        granted.set([READ]);
        component.save();
        expect(api.update).not.toHaveBeenCalled();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('form')).toBeNull();
    });

    it('blocks direct creation while permissions are not ready', () => {
        initialize();
        component.form.controls.fullName.setValue('Ana Oliveira');
        permissionReady.set(false);
        component.save();
        expect(api.create).not.toHaveBeenCalled();
    });

    it('blocks direct creation during authentication transition', () => {
        initialize();
        component.form.controls.fullName.setValue('Ana Oliveira');
        authBusy.set(true);
        component.save();
        expect(api.create).not.toHaveBeenCalled();
    });

    it('ignores a delayed professional response after session replacement', () => {
        const pending = new Subject<Professional>();
        api.get.mockReturnValue(pending);

        initialize(professional.id);

        generation.update(value => value + 1);
        pending.next(professional);
        pending.complete();

        expect(component.ready()).toBe(false);
        expect(component.form.controls.fullName.value).toBe('');
        expect(component.loading()).toBe(false);
    });

    it('does not navigate after a save response from a replaced session', () => {
        const pending = new Subject<Professional>();
        api.create.mockReturnValue(pending);

        initialize();
        component.form.controls.fullName.setValue('Ana Oliveira');
        component.save();

        generation.update(value => value + 1);
        pending.next(professional);
        pending.complete();

        expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
        expect(component.saving()).toBe(false);
    });

    it('allows cancel after management permission is revoked', () => {
        initialize();
        granted.set([READ]);
        component.cancel();

        expect(TestBed.inject(Router).navigate)
            .toHaveBeenCalledWith(['/admin/professionals']);
    });

});
