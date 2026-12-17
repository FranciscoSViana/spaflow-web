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
    CommonModule
} from '@angular/common';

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
    ServiceListComponent
} from './service-list.component';

import {
    SpaService
} from '../../models/spa-service.model';

import {
    ServiceCategory
} from '../../models/service-category.model';

import {
    CatalogPage
} from '../../models/catalog-page.model';

import {
    SpaServiceService
} from '../../services/spa-service.service';

import {
    ServiceCategoryService
} from '../../services/service-category.service';

describe('ServiceListComponent', () => {

    let fixture: ComponentFixture<ServiceListComponent>;

    let component: ServiceListComponent;

    const id =
        '11111111-1111-4111-8111-111111111111';

    const categoryId =
        '22222222-2222-4222-8222-222222222222';

    const category: ServiceCategory = {

        id: categoryId,

        name: 'Massagens',

        description: null,

        active: true,

        createdAt: '2026-12-15T12:00:00Z',

        updatedAt: '2026-12-15T12:00:00Z'
    };

    const service: SpaService = {

        id,

        categoryId,

        name: 'Massagem Relaxante',

        description: null,

        durationMinutes: 60,

        bufferBeforeMinutes: 5,

        bufferAfterMinutes: 10,

        price: 180,

        status: 'ACTIVE',

        publicVisible: true,

        createdAt: '2026-12-15T12:00:00Z',

        updatedAt: '2026-12-15T12:00:00Z'
    };

    const page: CatalogPage<SpaService> = {

        content: [service],

        totalElements: 1,

        totalPages: 1,

        number: 0,

        size: 20,

        numberOfElements: 1,

        first: true,

        last: true,

        empty: false
    };

    const serviceApi = {

        list: vi.fn(),

        changeStatus: vi.fn(),

        changeVisibility: vi.fn()
    };

    const categoryApi = {

        list: vi.fn()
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

        serviceApi.list.mockReturnValue(of(page));

        categoryApi.list.mockReturnValue(
            of([category])
        );

        await TestBed.configureTestingModule({

            declarations: [
                ServiceListComponent
            ],

            imports: [
                CommonModule,
                RouterModule
            ],

            providers: [
                { provide: AuthService, useValue: auth },
                { provide: TenantPermissionService, useValue: permissions },

                provideRouter([]),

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

        fixture = TestBed.createComponent(
            ServiceListComponent
        );

        component = fixture.componentInstance;
    });

    it('should create the component', () => {

        fixture.detectChanges();

        expect(component).toBeTruthy();
    });

    it('should load categories and services', () => {

        fixture.detectChanges();

        expect(categoryApi.list)
            .toHaveBeenCalledTimes(1);

        expect(serviceApi.list)
            .toHaveBeenCalledWith({

                page: 0,

                size: 20
            });

        expect(component.services()).toEqual([service]);
    });

    it('should expose pagination metadata', () => {

        fixture.detectChanges();

        expect(component.totalElements()).toBe(1);

        expect(component.totalPages()).toBe(1);
    });

    it('should resolve category names', () => {

        fixture.detectChanges();

        expect(component.categoryName(categoryId))
            .toBe('Massagens');
    });

    it('should handle unknown category names', () => {

        fixture.detectChanges();

        expect(component.categoryName('unknown'))
            .toBe('Categoria não disponível');
    });

    it('should apply search filters', () => {

        fixture.detectChanges();

        component.search.set(' Massagem ');

        component.applyFilters();

        expect(serviceApi.list)
            .toHaveBeenLastCalledWith({

                page: 0,

                size: 20,

                search: 'Massagem'
            });
    });

    it('should apply category filters', () => {

        fixture.detectChanges();

        component.categoryId.set(categoryId);

        component.applyFilters();

        expect(serviceApi.list)
            .toHaveBeenLastCalledWith({

                page: 0,

                size: 20,

                categoryId
            });
    });

    it('should apply status filters', () => {

        fixture.detectChanges();

        component.updateStatus('ACTIVE');

        component.applyFilters();

        expect(serviceApi.list)
            .toHaveBeenLastCalledWith({

                page: 0,

                size: 20,

                status: 'ACTIVE'
            });
    });

    it('should ignore invalid status filters', () => {

        fixture.detectChanges();

        component.updateStatus('INVALID');

        expect(component.status()).toBe('');
    });

    it('should clear all filters', () => {

        fixture.detectChanges();

        component.search.set('Massagem');

        component.categoryId.set(categoryId);

        component.updateStatus('ACTIVE');

        component.clearFilters();

        expect(component.search()).toBe('');

        expect(component.categoryId()).toBe('');

        expect(component.status()).toBe('');

        expect(serviceApi.list)
            .toHaveBeenLastCalledWith({

                page: 0,

                size: 20
            });
    });

    it('should navigate to the next page', () => {

        serviceApi.list.mockReturnValue(

            of({
                ...page,
                totalElements: 21,
                totalPages: 2,
                last: false
            })
        );

        fixture.detectChanges();

        serviceApi.list.mockReturnValue(

            of({
                ...page,
                totalElements: 21,
                totalPages: 2,
                number: 1,
                first: false
            })
        );

        component.nextPage();

        expect(serviceApi.list)
            .toHaveBeenLastCalledWith({

                page: 1,

                size: 20
            });

        expect(component.page()).toBe(1);
    });

    it('should not navigate before the first page', () => {

        fixture.detectChanges();

        component.previousPage();

        expect(serviceApi.list)
            .toHaveBeenCalledTimes(1);
    });

    it('should not navigate after the last page', () => {

        fixture.detectChanges();

        component.nextPage();

        expect(serviceApi.list)
            .toHaveBeenCalledTimes(1);
    });

    it('should ignore obsolete search responses', () => {

        const first =
            new Subject<CatalogPage<SpaService>>();

        const second =
            new Subject<CatalogPage<SpaService>>();

        serviceApi.list

            .mockReturnValueOnce(first)

            .mockReturnValueOnce(second);

        fixture.detectChanges();

        component.search.set('Novo serviço');

        component.applyFilters();

        const updated: SpaService = {

            ...service,

            name: 'Novo serviço'
        };

        second.next({

            ...page,

            content: [updated]
        });

        second.complete();

        first.next(page);

        first.complete();

        expect(component.services()).toEqual([updated]);
    });

    it('should handle service loading failures', () => {

        serviceApi.list.mockReturnValue(

            throwError(() => new HttpErrorResponse({

                status: 500
            }))
        );

        fixture.detectChanges();

        expect(component.error()).toBeTruthy();

        expect(component.loading()).toBe(false);
    });

    it('should handle category loading failures independently', () => {

        categoryApi.list.mockReturnValue(

            throwError(() => new HttpErrorResponse({

                status: 403
            }))
        );

        fixture.detectChanges();

        expect(component.categoryError())
            .toContain('permissão');

        expect(component.services()).toEqual([service]);
    });

    it('should request mutation confirmation', () => {

        fixture.detectChanges();

        component.requestMutation(service, 'STATUS');

        expect(component.selectedMutation()).toEqual({

            service,

            type: 'STATUS'
        });

        expect(serviceApi.changeStatus)
            .not.toHaveBeenCalled();
    });

    it('should cancel a mutation', () => {

        fixture.detectChanges();

        component.requestMutation(service, 'STATUS');

        component.cancelMutation();

        expect(component.selectedMutation()).toBeNull();
    });

    it('should deactivate a service', () => {

        serviceApi.changeStatus.mockReturnValue(

            of({
                ...service,
                status: 'INACTIVE'
            })
        );

        fixture.detectChanges();

        component.requestMutation(service, 'STATUS');

        component.confirmMutation();

        expect(serviceApi.changeStatus)
            .toHaveBeenCalledWith(

                id,

                { status: 'INACTIVE' }
            );

        expect(serviceApi.list)
            .toHaveBeenCalledTimes(2);

        expect(component.success()).toBeTruthy();
    });

    it('should activate an inactive service', () => {

        serviceApi.changeStatus.mockReturnValue(
            of(service)
        );

        fixture.detectChanges();

        component.requestMutation(

            {
                ...service,
                status: 'INACTIVE'
            },

            'STATUS'
        );

        component.confirmMutation();

        expect(serviceApi.changeStatus)
            .toHaveBeenCalledWith(

                id,

                { status: 'ACTIVE' }
            );
    });

    it('should hide a public service', () => {

        serviceApi.changeVisibility.mockReturnValue(

            of({
                ...service,
                publicVisible: false
            })
        );

        fixture.detectChanges();

        component.requestMutation(service, 'VISIBILITY');

        component.confirmMutation();

        expect(serviceApi.changeVisibility)
            .toHaveBeenCalledWith(

                id,

                { publicVisible: false }
            );
    });

    it('should publish a hidden service', () => {

        serviceApi.changeVisibility.mockReturnValue(
            of(service)
        );

        fixture.detectChanges();

        component.requestMutation(

            {
                ...service,
                publicVisible: false
            },

            'VISIBILITY'
        );

        component.confirmMutation();

        expect(serviceApi.changeVisibility)
            .toHaveBeenCalledWith(

                id,

                { publicVisible: true }
            );
    });

    it('should prevent duplicated mutations', () => {

        const response = new Subject<SpaService>();

        serviceApi.changeStatus.mockReturnValue(
            response
        );

        fixture.detectChanges();

        component.requestMutation(service, 'STATUS');

        component.confirmMutation();

        component.confirmMutation();

        expect(serviceApi.changeStatus)
            .toHaveBeenCalledTimes(1);

        expect(component.mutating()).toBe(true);

        response.complete();

        expect(component.mutating()).toBe(false);
    });

    it('should handle mutation conflicts', () => {

        serviceApi.changeStatus.mockReturnValue(

            throwError(() => new HttpErrorResponse({

                status: 409
            }))
        );

        fixture.detectChanges();

        component.requestMutation(service, 'STATUS');

        component.confirmMutation();

        expect(component.error()).toContain('conflito');

        expect(component.mutating()).toBe(false);

        expect(component.services()).toEqual([service]);
    });

    it('should not mutate without confirmation', () => {

        fixture.detectChanges();

        component.confirmMutation();

        expect(serviceApi.changeStatus)
            .not.toHaveBeenCalled();

        expect(serviceApi.changeVisibility)
            .not.toHaveBeenCalled();
    });

    it('should preserve read-only access without management controls', () => {
        granted.set([READ]);
        fixture.detectChanges();
        const host: HTMLElement = fixture.nativeElement;
        expect(component.canRead()).toBe(true);
        expect(component.canManage()).toBe(false);
        expect(host.querySelector('table')).not.toBeNull();
        expect(host.querySelector('a[routerLink="new"]')).toBeNull();
        expect(host.querySelector('tbody .catalog-actions')).toBeNull();
        component.requestMutation(service, 'STATUS');
        component.confirmMutation();
        expect(component.selectedMutation()).toBeNull();
        expect(serviceApi.changeStatus).not.toHaveBeenCalled();
        expect(serviceApi.changeVisibility).not.toHaveBeenCalled();
    });

    it('should block all reads without read permission', () => {
        granted.set([MANAGE]);
        fixture.detectChanges();
        component.load();
        expect(serviceApi.list).not.toHaveBeenCalled();
        expect(categoryApi.list).not.toHaveBeenCalled();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelector('table')).toBeNull();
        expect(host.querySelector('a[routerLink="new"]')).toBeNull();
        expect(component.canManage()).toBe(false);
    });

    it('should deny loading before permissions are ready', () => {
        permissionReady.set(false);
        fixture.detectChanges();
        component.load();
        expect(serviceApi.list).not.toHaveBeenCalled();
        expect(categoryApi.list).not.toHaveBeenCalled();
    });

    it('should expose management controls when both permissions are granted', () => {
        fixture.detectChanges();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelector('a[routerLink="new"]')).not.toBeNull();
        expect(host.querySelector('tbody .catalog-actions')).not.toBeNull();
    });

    it('should recheck permission before confirming a pending action', () => {
        fixture.detectChanges();
        component.requestMutation(service, 'STATUS');
        expect(component.selectedMutation()).not.toBeNull();
        granted.set([READ]);
        component.confirmMutation();
        expect(serviceApi.changeStatus).not.toHaveBeenCalled();
        expect(serviceApi.changeVisibility).not.toHaveBeenCalled();
        expect(component.selectedMutation()).toBeNull();
    });

    it('should hide confirmation and remove pending action on observed revocation', () => {
        fixture.detectChanges();
        component.requestMutation(service, 'STATUS');
        fixture.detectChanges();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelector('.catalog-confirmation')).not.toBeNull();
        granted.set([READ]);
        fixture.detectChanges();
        expect(host.querySelector('.catalog-confirmation')).toBeNull();
        granted.set([READ, MANAGE]);
        fixture.detectChanges();
        expect(component.selectedMutation()).toBeNull();
        component.confirmMutation();
        expect(serviceApi.changeStatus).not.toHaveBeenCalled();
        expect(serviceApi.changeVisibility).not.toHaveBeenCalled();
    });

    it('should block confirmation after a tenant session change', () => {
        fixture.detectChanges();
        component.requestMutation(service, 'STATUS');
        generation.update(value => value + 1);
        component.confirmMutation();
        expect(serviceApi.changeStatus).not.toHaveBeenCalled();
        expect(serviceApi.changeVisibility).not.toHaveBeenCalled();
        fixture.detectChanges();
        const host: HTMLElement = fixture.nativeElement;
        expect(host.querySelector('table')).toBeNull();
    });

    it('should ignore delayed read responses after a session change', () => {
        const response = new Subject<CatalogPage<SpaService>>();
        serviceApi.list.mockReturnValue(response);
        fixture.detectChanges();
        generation.update(value => value + 1);
        response.next(page);
        response.complete();
        expect(component.services()).toEqual([]);
        expect(component.loading()).toBe(false);
    });

    it('should ignore delayed read responses after losing read permission', () => {
        const response = new Subject<CatalogPage<SpaService>>();
        serviceApi.list.mockReturnValue(response);
        fixture.detectChanges();
        granted.set([]);
        response.next(page);
        response.complete();
        expect(component.services()).toEqual([]);
    });

    it('should ignore delayed management responses after session replacement', () => {
        const response = new Subject<SpaService>();
        serviceApi.changeStatus.mockReturnValue(response);
        fixture.detectChanges();
        component.requestMutation(service, 'STATUS');
        component.confirmMutation();
        generation.update(value => value + 1);
        response.next(service);
        response.complete();
        expect(component.success()).toBeNull();
        expect(component.mutating()).toBe(false);
        expect(serviceApi.list).toHaveBeenCalledTimes(1);
    });

    it('should block visibility change when permission is revoked before confirmation', () => {
        fixture.detectChanges();
        component.requestMutation(service, 'VISIBILITY');
        granted.set([READ]);
        component.confirmMutation();
        expect(serviceApi.changeVisibility).not.toHaveBeenCalled();
        expect(component.selectedMutation()).toBeNull();
    });

    it('should deny filter searches and category requests after session replacement', () => {
        fixture.detectChanges();
        generation.update(value => value + 1);
        component.applyFilters();
        component.clearFilters();
        component.nextPage();
        component.previousPage();
        expect(serviceApi.list).toHaveBeenCalledTimes(1);
        expect(categoryApi.list).toHaveBeenCalledTimes(1);
    });
});
