import { signal } from '@angular/core';
import { AuthService } from '../../../../../core/auth/services/auth';
import { TenantPermissionService } from '../../../../../core/auth/services/tenant-permission.service';
import {
    TENANT_PERMISSIONS,
    TenantPermissionCode
} from '../../../../../core/auth/constants/tenant-permissions.constants';

import {
    CommonModule
} from '@angular/common';

import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    ReactiveFormsModule
} from '@angular/forms';

import {
    ActivatedRoute,
    RouterModule,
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
    ProfessionalServicesComponent
} from './professional-services.component';

import {
    ProfessionalService
} from '../../services/professional.service';

import {
    Professional
} from '../../models/professional.model';

import {
    ProfessionalServiceAssociation
} from '../../models/professional-service.model';

import {
    SpaServiceService
} from '../../../catalog/services/spa-service.service';

import {
    SpaService
} from '../../../catalog/models/spa-service.model';

describe('ProfessionalServicesComponent', () => {

    let fixture:
        ComponentFixture<ProfessionalServicesComponent>;

    let component: ProfessionalServicesComponent;

    const professionalId =
        '11111111-1111-4111-8111-111111111111';

    const serviceId =
        '22222222-2222-4222-8222-222222222222';

    const professional: Professional = {

        id: professionalId,

        fullName: 'Ana Oliveira',

        email: null,

        phone: null,

        biography: null,

        status: 'ACTIVE',

        publicVisible: true,

        createdAt: '2026-12-15T10:00:00Z',

        updatedAt: '2026-12-15T10:00:00Z'
    };

    const spaService: SpaService = {

        id: serviceId,

        categoryId:
            '33333333-3333-4333-8333-333333333333',

        name: 'Massagem Relaxante',

        description: null,

        durationMinutes: 60,

        bufferBeforeMinutes: 0,

        bufferAfterMinutes: 0,

        price: 180,

        status: 'ACTIVE',

        publicVisible: true,

        createdAt: '2026-12-15T10:00:00Z',

        updatedAt: '2026-12-15T10:00:00Z'
    };

    const association: ProfessionalServiceAssociation = {

        professionalId,

        serviceId,

        customPrice: null,

        customDurationMinutes: null
    };

    const api = {

        get: vi.fn(),

        listServices: vi.fn(),

        assignService: vi.fn(),

        removeService: vi.fn()
    };

    const catalog = {

        list: vi.fn()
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

        api.get.mockReturnValue(of(professional));

        api.listServices.mockReturnValue(of([]));

        api.assignService.mockReturnValue(of(association));

        api.removeService.mockReturnValue(of(undefined));

        catalog.list.mockReturnValue(of({

            content: [spaService],

            totalElements: 1,

            totalPages: 1,

            number: 0,

            size: 20,

            numberOfElements: 1,

            first: true,

            last: true,

            empty: false
        }));

        await TestBed.configureTestingModule({

            declarations: [
                ProfessionalServicesComponent
            ],

            imports: [

                CommonModule,

                ReactiveFormsModule,

                RouterModule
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
                    provide: SpaServiceService,
                    useValue: catalog
                },

                {
                    provide: ActivatedRoute,

                    useValue: {

                        snapshot: {

                            paramMap: convertToParamMap({
                                id: professionalId
                            })
                        }
                    }
                }
            ]

        }).compileComponents();

        fixture = TestBed.createComponent(
            ProfessionalServicesComponent
        );

        component = fixture.componentInstance;
    });

    function initialize(): void {

        fixture.detectChanges();
    }

    it('loads professional and associations', () => {

        initialize();

        expect(api.get)
            .toHaveBeenCalledWith(professionalId);

        expect(api.listServices)
            .toHaveBeenCalledWith(professionalId);

        expect(component.ready()).toBe(true);
    });

    it('loads active catalog services', () => {

        initialize();

        expect(catalog.list).toHaveBeenCalledWith({

            page: 0,

            size: 20,

            status: 'ACTIVE'
        });

        expect(component.availableServices())
            .toEqual([spaService]);
    });

    it('excludes already associated services', () => {

        api.listServices.mockReturnValue(
            of([association])
        );

        initialize();

        expect(component.availableServices())
            .toEqual([]);
    });

    it('assigns service with default values', () => {

        initialize();

        component.form.controls.serviceId
            .setValue(serviceId);

        component.assign();

        expect(api.assignService).toHaveBeenCalledWith(

            professionalId,

            {

                serviceId,

                customPrice: null,

                customDurationMinutes: null
            }
        );

        expect(component.associations())
            .toEqual([association]);
    });

    it('preserves explicit zero price', () => {

        initialize();

        api.assignService.mockReturnValue(of({

            ...association,

            customPrice: 0,

            customDurationMinutes: 90
        }));

        component.form.setValue({

            serviceId,

            customPrice: 0,

            customDurationMinutes: 90
        });

        component.assign();

        expect(api.assignService).toHaveBeenCalledWith(

            professionalId,

            {

                serviceId,

                customPrice: 0,

                customDurationMinutes: 90
            }
        );
    });

    it.each([4, 481])(
        'rejects invalid duration %s',
        duration => {

            initialize();

            component.form.setValue({

                serviceId,

                customPrice: null,

                customDurationMinutes: duration
            });

            component.assign();

            expect(api.assignService)
                .not.toHaveBeenCalled();
        }
    );

    it('rejects invalid price', () => {

        initialize();

        component.form.setValue({

            serviceId,

            customPrice: -1,

            customDurationMinutes: null
        });

        component.assign();

        expect(api.assignService)
            .not.toHaveBeenCalled();
    });

    it('prevents duplicate assignments', () => {

        initialize();

        const pending =
            new Subject<ProfessionalServiceAssociation>();

        api.assignService.mockReturnValue(pending);

        component.form.controls.serviceId
            .setValue(serviceId);

        component.assign();

        component.assign();

        expect(api.assignService)
            .toHaveBeenCalledTimes(1);

        pending.complete();
    });

    it('removes association after confirmation', () => {

        api.listServices.mockReturnValue(
            of([association])
        );

        initialize();

        component.requestRemoval(association);

        component.confirmRemoval();

        expect(api.removeService)
            .toHaveBeenCalledWith(
                professionalId,
                serviceId
            );

        expect(component.associations())
            .toEqual([]);
    });

    it('cancels association removal', () => {

        api.listServices.mockReturnValue(
            of([association])
        );

        initialize();

        component.requestRemoval(association);

        component.cancelRemoval();

        component.confirmRemoval();

        expect(api.removeService)
            .not.toHaveBeenCalled();
    });

    it('preserves association after removal failure', () => {

        api.listServices.mockReturnValue(
            of([association])
        );

        api.removeService.mockReturnValue(
            throwError(() => new Error('Failure'))
        );

        initialize();

        component.requestRemoval(association);

        component.confirmRemoval();

        expect(component.associations())
            .toEqual([association]);

        expect(component.error())
            .not.toBe('');
    });

    it('handles professional loading failure', () => {

        api.get.mockReturnValue(
            throwError(() => new Error('Failure'))
        );

        initialize();

        expect(component.ready()).toBe(false);

        expect(component.error()).not.toBe('');
    });

    it('preserves associations after catalog failure', () => {

        api.listServices.mockReturnValue(
            of([association])
        );

        catalog.list.mockReturnValue(
            throwError(() => new Error('Failure'))
        );

        initialize();

        expect(component.ready()).toBe(true);

        expect(component.associations())
            .toEqual([association]);

        expect(component.catalogError())
            .not.toBe('');
    });


    it('blocks specialties without professionals read', () => {
        granted.set([MANAGE, CATALOG_READ]);
        initialize();

        expect(api.get).not.toHaveBeenCalled();
        expect(api.listServices).not.toHaveBeenCalled();
        expect(catalog.list).not.toHaveBeenCalled();
    });

    it('blocks specialties without professionals manage', () => {
        granted.set([READ, CATALOG_READ]);
        initialize();

        expect(api.get).not.toHaveBeenCalled();
        expect(api.listServices).not.toHaveBeenCalled();
        expect(catalog.list).not.toHaveBeenCalled();
    });

    it('blocks specialties without catalog read', () => {
        granted.set([READ, MANAGE]);
        initialize();

        component.loadCatalog(0);

        expect(api.get).not.toHaveBeenCalled();
        expect(catalog.list).not.toHaveBeenCalled();
        expect(fixture.nativeElement.querySelector('form')).toBeNull();
    });

    it('blocks direct assignment after catalog read is revoked', () => {
        initialize();

        component.form.controls.serviceId.setValue(serviceId);
        granted.set([READ, MANAGE]);
        component.assign();

        expect(api.assignService).not.toHaveBeenCalled();
    });

    it('blocks direct assignment after management revocation', () => {
        initialize();

        component.form.controls.serviceId.setValue(serviceId);
        granted.set([READ, CATALOG_READ]);
        component.assign();

        expect(api.assignService).not.toHaveBeenCalled();
    });

    it('rechecks catalog permission before confirming removal', () => {
        api.listServices.mockReturnValue(of([association]));

        initialize();

        component.requestRemoval(association);
        granted.set([READ, MANAGE]);
        component.confirmRemoval();

        expect(api.removeService).not.toHaveBeenCalled();
        expect(component.selectedRemoval()).toBeNull();
    });

    it('blocks direct catalog pagination after session replacement', () => {
        initialize();

        generation.update(value => value + 1);
        component.loadCatalog(1);

        expect(catalog.list).toHaveBeenCalledTimes(1);
    });

    it('ignores delayed association load from a replaced session', () => {
        const pending =
            new Subject<readonly ProfessionalServiceAssociation[]>();

        api.listServices.mockReturnValue(pending);

        initialize();

        generation.update(value => value + 1);

        pending.next([association]);
        pending.complete();

        expect(component.associations()).toEqual([]);
        expect(component.ready()).toBe(false);
        expect(catalog.list).not.toHaveBeenCalled();
    });

    it('ignores delayed assignment response from a replaced session', () => {
        const pending = new Subject<ProfessionalServiceAssociation>();
        api.assignService.mockReturnValue(pending);

        initialize();

        component.form.controls.serviceId.setValue(serviceId);
        component.assign();

        generation.update(value => value + 1);

        pending.next(association);
        pending.complete();

        expect(component.associations()).toEqual([]);
        expect(component.success()).toBe('');
        expect(component.saving()).toBe(false);
    });

    it('hides previously loaded professional data when authorization is lost', () => {
        initialize();

        granted.set([READ, MANAGE]);
        fixture.detectChanges();

        const host: HTMLElement = fixture.nativeElement;

        expect(host.textContent).not.toContain(professional.fullName);
        expect(host.querySelector('form')).toBeNull();
    });

});
