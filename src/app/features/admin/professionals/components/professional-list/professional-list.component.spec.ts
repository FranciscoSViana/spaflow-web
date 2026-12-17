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
                { provide: AuthService, useValue: auth },
                { provide: TenantPermissionService, useValue: permissions },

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


    it('renders read-only data without management actions', () => {
        granted.set([READ]);
        initialize();

        const host: HTMLElement = fixture.nativeElement;

        expect(host.textContent).toContain('Ana Oliveira');
        expect(host.querySelector('tbody .pf-actions')).toBeNull();
        expect(host.querySelector('a[routerLink="new"]')).toBeNull();

        component.requestMutation(professional, 'STATUS');
        component.confirmMutation();

        expect(api.changeStatus).not.toHaveBeenCalled();
    });

    it('blocks list without read permission', () => {
        granted.set([MANAGE, CATALOG_READ]);
        initialize();
        component.load();

        expect(api.list).not.toHaveBeenCalled();
        expect(fixture.nativeElement.querySelector('table')).toBeNull();
    });

    it('blocks list when permissions are unavailable', () => {
        permissionReady.set(false);
        initialize();

        expect(api.list).not.toHaveBeenCalled();
    });

    it('hides specialties when catalog read is missing', () => {
        granted.set([READ, MANAGE]);
        initialize();

        expect(component.canManage()).toBe(true);
        expect(component.canManageSpecialties()).toBe(false);
        expect(fixture.nativeElement.textContent)
            .not.toContain('Especialidades');
    });

    it('rechecks management permission before status confirmation', () => {
        initialize();

        component.requestMutation(professional, 'STATUS');
        granted.set([READ]);
        component.confirmMutation();

        expect(api.changeStatus).not.toHaveBeenCalled();
        expect(component.selectedMutation()).toBeNull();
    });

    it('rechecks management permission before visibility confirmation', () => {
        initialize();

        component.requestMutation(professional, 'VISIBILITY');
        granted.set([READ]);
        component.confirmMutation();

        expect(api.changeVisibility).not.toHaveBeenCalled();
    });

    it('ignores late list responses from a replaced session', () => {
        const pending = new Subject<ProfessionalPage>();
        api.list.mockReturnValue(pending);

        initialize();

        generation.update(value => value + 1);
        pending.next(page);
        pending.complete();

        expect(component.result()).toBeNull();
        expect(component.loading()).toBe(false);
    });

    it('discards pending confirmation after observed permission loss', () => {
        initialize();

        component.requestMutation(professional, 'STATUS');
        fixture.detectChanges();

        granted.set([READ]);
        fixture.detectChanges();

        granted.set([READ, MANAGE, CATALOG_READ]);
        fixture.detectChanges();

        expect(component.selectedMutation()).toBeNull();

        component.confirmMutation();

        expect(api.changeStatus).not.toHaveBeenCalled();
    });

});
