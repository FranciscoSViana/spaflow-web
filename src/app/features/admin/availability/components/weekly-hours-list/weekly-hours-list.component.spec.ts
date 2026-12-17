import { signal as authorizationSignal } from '@angular/core';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS, TenantPermissionCode } from '../../../../../core/auth/constants/tenant-permissions.constants';

import {
    CommonModule
} from '@angular/common';

import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    RouterModule,
    provideRouter
} from '@angular/router';

import {
    Subject,
    of,
    throwError
} from 'rxjs';

import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    ProfessionalService
} from '../../../professionals/services/professional.service';

import {
    Professional
} from '../../../professionals/models/professional.model';

import {
    WeeklyHoursService
} from '../../services/weekly-hours.service';

import {
    WeeklyHours
} from '../../models/weekly-hours.model';

import {
    WeeklyHoursListComponent
} from './weekly-hours-list.component';

describe('WeeklyHoursListComponent', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const professionalId =
        '22222222-2222-4222-8222-222222222222';

    const hours: WeeklyHours = {

        id: '33333333-3333-4333-8333-333333333333',

        tenantId,

        professionalId: null,

        dayOfWeek: 'MONDAY',

        start: '09:00:00',

        end: '18:00:00'
    };

    const professional: Professional = {

        id: professionalId,

        fullName: 'Profissional de teste',

        email: null,

        phone: null,

        biography: null,

        status: 'ACTIVE',

        publicVisible: true,

        createdAt: '2026-12-01T12:00:00Z',

        updatedAt: '2026-12-01T12:00:00Z'
    };

    const professionalPage = {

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

    let fixture:
        ComponentFixture<WeeklyHoursListComponent>;

    let component: WeeklyHoursListComponent;

    const service = {

        list: vi.fn(),

        delete: vi.fn()
    };

    const professionalService = {

        list: vi.fn()
    };

    const AUTH_READ = TENANT_PERMISSIONS.AVAILABILITY_READ;
    const AUTH_MANAGE = TENANT_PERMISSIONS.AVAILABILITY_MANAGE;
    const AUTH_PROFESSIONALS_READ = TENANT_PERMISSIONS.PROFESSIONALS_READ;

    const AUTH_ALL: readonly TenantPermissionCode[] = [
        AUTH_READ,
        AUTH_MANAGE,
        AUTH_PROFESSIONALS_READ
    ];

    const AUTH_READ_ONLY: readonly TenantPermissionCode[] = [
        AUTH_READ,
        AUTH_PROFESSIONALS_READ
    ];

    const granted = authorizationSignal<readonly TenantPermissionCode[]>(AUTH_ALL);
    const permissionReady = authorizationSignal(true);

    const actionAuthorization = {
        canExecute: (required: readonly TenantPermissionCode[]): boolean =>
            permissionReady() &&
            required.every(permission => granted().includes(permission))
    };

    beforeEach(async () => {
        granted.set(AUTH_ALL);
        permissionReady.set(true);

        vi.resetAllMocks();

        service.list.mockReturnValue(
            of([hours])
        );

        service.delete.mockReturnValue(
            of(undefined)
        );

        professionalService.list.mockReturnValue(
            of(professionalPage)
        );

        await TestBed.configureTestingModule({

            declarations: [
                WeeklyHoursListComponent
            ],

            imports: [
                CommonModule,
                RouterModule
            ],

            providers: [

                provideRouter([]),

                {
                    provide: WeeklyHoursService,
                    useValue: service
                },

                {
                    provide: ProfessionalService,
                    useValue: professionalService
                }

            ]

        }).overrideComponent(WeeklyHoursListComponent, {
            set: {
                providers: [{
                    provide: TenantActionAuthorizationService,
                    useValue: actionAuthorization
                }]
            }
        }).compileComponents();

        fixture = TestBed.createComponent(
            WeeklyHoursListComponent
        );

        component = fixture.componentInstance;

        fixture.detectChanges();
    });

    it('should create component', () => {

        expect(component).toBeTruthy();
    });

    it('should load establishment hours initially', () => {

        expect(service.list).toHaveBeenCalledWith({
            professionalId: null
        });

        expect(component.hours()).toEqual([hours]);
    });

    it('should load first professional page', () => {

        expect(
            professionalService.list
        ).toHaveBeenCalledWith({
            page: 0,
            size: 20
        });

        expect(
            component.professionals()
        ).toEqual([professional]);
    });

    it('should filter hours by professional', () => {

        service.list.mockReturnValue(
            of([
                {
                    ...hours,
                    professionalId
                }
            ])
        );

        component.changeProfessional(professionalId);

        expect(service.list).toHaveBeenLastCalledWith({
            professionalId
        });

        expect(component.professionalId())
            .toBe(professionalId);
    });

    it('should reject unknown professional selection', () => {

        const previousCalls =
            service.list.mock.calls.length;

        component.changeProfessional(
            '44444444-4444-4444-8444-444444444444'
        );

        expect(service.list.mock.calls.length)
            .toBe(previousCalls);

        expect(component.professionalId())
            .toBeNull();
    });

    it('should filter hours by day', () => {

        component.changeDay('MONDAY');

        expect(service.list).toHaveBeenLastCalledWith({
            professionalId: null,
            dayOfWeek: 'MONDAY'
        });
    });

    it('should clear day filter', () => {

        component.changeDay('MONDAY');

        component.changeDay('');

        expect(service.list).toHaveBeenLastCalledWith({
            professionalId: null
        });
    });

    it('should reject invalid day', () => {

        const previousCalls =
            service.list.mock.calls.length;

        component.changeDay('INVALID');

        expect(service.list.mock.calls.length)
            .toBe(previousCalls);
    });

    it('should sort hours by weekday and start time', () => {

        const second: WeeklyHours = {

            ...hours,

            id: '44444444-4444-4444-8444-444444444444',

            dayOfWeek: 'TUESDAY'
        };

        component.hours.set([second, hours]);

        expect(
            component.sortedHours()
        ).toEqual([hours, second]);
    });

    it('should require confirmation before deletion', () => {

        component.requestDeletion(hours);

        expect(
            component.selectedDeletion()
        ).toEqual(hours);

        expect(service.delete)
            .not.toHaveBeenCalled();
    });

    it('should cancel deletion without HTTP request', () => {

        component.requestDeletion(hours);

        component.cancelDeletion();

        expect(
            component.selectedDeletion()
        ).toBeNull();

        expect(service.delete)
            .not.toHaveBeenCalled();
    });

    it('should delete selected weekly hours', () => {

        component.requestDeletion(hours);

        component.confirmDeletion();

        expect(service.delete)
            .toHaveBeenCalledWith(hours.id);

        expect(component.hours()).toEqual([]);

        expect(component.selectedDeletion())
            .toBeNull();

        expect(component.success())
            .toContain('sucesso');
    });

    it('should prevent duplicate deletion requests', () => {

        const pending = new Subject<void>();

        service.delete.mockReturnValue(pending);

        component.requestDeletion(hours);

        component.confirmDeletion();

        component.confirmDeletion();

        expect(service.delete)
            .toHaveBeenCalledTimes(1);

        pending.next(undefined);

        pending.complete();

        expect(component.deleting()).toBe(false);
    });

    it('should preserve hours after booking conflict', () => {

        service.delete.mockReturnValue(

            throwError(() => new HttpErrorResponse({
                status: 409
            }))
        );

        component.requestDeletion(hours);

        component.confirmDeletion();

        expect(component.hours()).toEqual([hours]);

        expect(component.error())
            .toContain('conflita');

        expect(component.deleting()).toBe(false);
    });

    it('should clear previous results during reload', () => {

        const pending =
            new Subject<readonly WeeklyHours[]>();

        service.list.mockReturnValue(pending);

        component.load();

        expect(component.loading()).toBe(true);

        expect(component.hours()).toEqual([]);

        pending.next([hours]);

        pending.complete();

        expect(component.loading()).toBe(false);
    });

    it('should handle hours loading failure', () => {

        service.list.mockReturnValue(

            throwError(() => new HttpErrorResponse({
                status: 503
            }))
        );

        component.load();

        expect(component.hours()).toEqual([]);

        expect(component.loaded()).toBe(false);

        expect(component.error())
            .toContain('temporariamente indisponível');
    });

    it('should handle professional loading failure independently', () => {

        professionalService.list.mockReturnValue(

            throwError(() => new HttpErrorResponse({
                status: 403
            }))
        );

        component.loadProfessionals(0);

        expect(component.professionalError())
            .toContain('permissão');

        expect(component.hours()).toEqual([hours]);
    });

    it('should preserve selected professional across pages', () => {

        component.changeProfessional(professionalId);

        professionalService.list.mockReturnValue(

            of({
                ...professionalPage,
                content: [],
                number: 1,
                totalPages: 2
            })
        );

        component.loadProfessionals(1);

        expect(component.professionals())
            .toContainEqual(professional);

        expect(component.professionalId())
            .toBe(professionalId);
    });

    it('should prevent filter changes during deletion', () => {

        const pending = new Subject<void>();

        service.delete.mockReturnValue(pending);

        component.requestDeletion(hours);

        component.confirmDeletion();

        component.changeDay('MONDAY');

        expect(component.dayFilter()).toBeNull();

        pending.complete();
    });

    it('should render weekly hours table', () => {

        const element =
            fixture.nativeElement as HTMLElement;

        expect(
            element.querySelector('table')
        ).not.toBeNull();

        expect(element.textContent)
            .toContain('Segunda-feira');
    });

    it('should render empty state', () => {

        service.list.mockReturnValue(of([]));

        component.load();

        fixture.detectChanges();

        const element =
            fixture.nativeElement as HTMLElement;

        expect(element.textContent)
            .toContain('Nenhum horário semanal encontrado.');
    });


    it('should hide mutations and reject deletion for read-only users', () => {
        granted.set(AUTH_READ_ONLY);
        fixture.detectChanges();

        expect(component.canAccess()).toBe(true);
        expect(component.canManage()).toBe(false);

        component.requestDeletion(hours);
        component.confirmDeletion();

        expect(component.selectedDeletion()).toBeNull();
        expect(service.delete).not.toHaveBeenCalled();

        const element = fixture.nativeElement as HTMLElement;

        expect(element.querySelector('a[href*="/weekly-hours/new"]')).toBeNull();
        expect(element.querySelector('button.wh-danger')).toBeNull();
    });

    it('should cancel pending confirmation after management revocation', () => {
        component.requestDeletion(hours);

        expect(component.selectedDeletion()).not.toBeNull();

        granted.set(AUTH_READ_ONLY);
        component.confirmDeletion();

        expect(component.selectedDeletion()).toBeNull();
        expect(service.delete).not.toHaveBeenCalled();
    });

    it('should block direct reads after availability permission revocation', () => {
        service.list.mockClear();
        professionalService.list.mockClear();

        granted.set([AUTH_PROFESSIONALS_READ]);

        component.load();
        component.loadProfessionals(0);

        expect(service.list).not.toHaveBeenCalled();
        expect(professionalService.list).not.toHaveBeenCalled();
        expect(component.hours()).toEqual([]);
    });

    it('should discard delayed results after observed access revocation', () => {
        const pending = new Subject<readonly WeeklyHours[]>();

        service.list.mockReturnValue(pending);
        component.load();

        granted.set([]);
        fixture.detectChanges();

        granted.set(AUTH_ALL);

        pending.next([hours]);
        pending.complete();

        expect(component.canAccess()).toBe(false);
        expect(component.hours()).toEqual([]);
    });

    it('should deny new requests while permissions are unavailable', () => {
        permissionReady.set(false);
        service.list.mockClear();

        component.load();

        expect(service.list).not.toHaveBeenCalled();
        expect(component.canAccess()).toBe(false);
    });
});
