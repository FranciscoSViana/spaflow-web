import { signal as authorizationSignal } from '@angular/core';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { TENANT_PERMISSIONS, TenantPermissionCode } from '../../../../../core/auth/constants/tenant-permissions.constants';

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
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    AuthService
} from '../../../../../core/auth/services/auth';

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
    WeeklyHoursFormComponent
} from './weekly-hours-form.component';

describe('WeeklyHoursFormComponent', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const professionalId =
        '33333333-3333-4333-8333-333333333333';

    const hoursId =
        '44444444-4444-4444-8444-444444444444';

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

    const hours: WeeklyHours = {

        id: hoursId,

        tenantId,

        professionalId: null,

        dayOfWeek: 'MONDAY',

        start: '09:00:00',

        end: '18:00:00'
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

    const auth = {

        user: vi.fn(),

        generation: vi.fn(),

        isAuthenticated: vi.fn()
    };

    const service = {

        get: vi.fn(),

        create: vi.fn(),

        update: vi.fn()
    };

    const professionalService = {

        list: vi.fn(),

        get: vi.fn()
    };

    let fixture:
        ComponentFixture<WeeklyHoursFormComponent>;

    let component: WeeklyHoursFormComponent;

    let routeParams: Record<string, string>;

    let queryParams: Record<string, string>;

    let navigate: ReturnType<typeof vi.spyOn>;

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

        routeParams = {};

        queryParams = {};

        auth.user.mockReturnValue({
            tenantId,
            userId
        });

        auth.generation.mockReturnValue(1);

        auth.isAuthenticated.mockReturnValue(true);

        service.get.mockReturnValue(of(hours));

        service.create.mockReturnValue(of(hours));

        service.update.mockReturnValue(of(hours));

        professionalService.list.mockReturnValue(
            of(professionalPage)
        );

        professionalService.get.mockReturnValue(
            of(professional)
        );

        await TestBed.configureTestingModule({

            declarations: [
                WeeklyHoursFormComponent
            ],

            imports: [
                ReactiveFormsModule
            ],

            providers: [

                provideRouter([]),

                {
                    provide: AuthService,
                    useValue: auth
                },

                {
                    provide: WeeklyHoursService,
                    useValue: service
                },

                {
                    provide: ProfessionalService,
                    useValue: professionalService
                },

                {
                    provide: ActivatedRoute,

                    useValue: {

                        get snapshot() {

                            return {

                                paramMap:
                                    convertToParamMap(routeParams),

                                queryParamMap:
                                    convertToParamMap(queryParams)

                            };
                        }
                    }
                }

            ]

        }).overrideComponent(WeeklyHoursFormComponent, {
            set: {
                providers: [{
                    provide: TenantActionAuthorizationService,
                    useValue: actionAuthorization
                }]
            }
        }).compileComponents();

        navigate = vi.spyOn(
            TestBed.inject(Router),
            'navigate'
        ).mockResolvedValue(true);
    });

    function initialize(): void {

        fixture = TestBed.createComponent(
            WeeklyHoursFormComponent
        );

        component = fixture.componentInstance;

        fixture.detectChanges();
    }

    it('should initialize creation form', () => {

        initialize();

        expect(component.ready()).toBe(true);

        expect(component.editing()).toBe(false);

        expect(
            component.form.controls.professionalId.value
        ).toBe('');

        expect(service.get).not.toHaveBeenCalled();
    });

    it('should load professional page on creation', () => {

        initialize();

        expect(professionalService.list)
            .toHaveBeenCalledWith({
                page: 0,
                size: 20
            });
    });

    it('should create establishment weekly hours', () => {

        initialize();

        component.save();

        expect(service.create).toHaveBeenCalledWith({

            professionalId: null,

            dayOfWeek: 'MONDAY',

            start: '09:00:00',

            end: '18:00:00'

        });

        expect(navigate).toHaveBeenCalledWith([
            '/admin/availability/weekly-hours'
        ]);
    });

    it('should create professional weekly hours', () => {

        initialize();

        component.form.controls.professionalId.setValue(
            professionalId
        );

        component.save();

        expect(service.create).toHaveBeenCalledWith({

            professionalId,

            dayOfWeek: 'MONDAY',

            start: '09:00:00',

            end: '18:00:00'

        });
    });

    it('should preload professional from query parameter', () => {

        queryParams = {
            professionalId
        };

        initialize();

        expect(professionalService.get)
            .toHaveBeenCalledWith(professionalId);

        expect(
            component.form.controls.professionalId.value
        ).toBe(professionalId);

        expect(component.ready()).toBe(true);
    });

    it('should reject invalid professional query parameter', () => {

        queryParams = {
            professionalId: 'invalid'
        };

        initialize();

        expect(component.ready()).toBe(false);

        expect(professionalService.get)
            .not.toHaveBeenCalled();
    });

    it('should reject inactive initial professional', () => {

        queryParams = {
            professionalId
        };

        professionalService.get.mockReturnValue(
            of({
                ...professional,
                status: 'INACTIVE'
            })
        );

        initialize();

        expect(component.ready()).toBe(false);

        expect(component.error())
            .toContain('não está disponível');
    });

    it('should reject unknown professional selection', () => {

        initialize();

        component.form.controls.professionalId.setValue(
            hoursId
        );

        component.save();

        expect(service.create).not.toHaveBeenCalled();

        expect(component.error())
            .toContain('profissional ativo');
    });

    it('should reject inactive professional selection', () => {

        professionalService.list.mockReturnValue(
            of({
                ...professionalPage,
                content: [
                    {
                        ...professional,
                        status: 'INACTIVE'
                    }
                ]
            })
        );

        initialize();

        component.form.controls.professionalId.setValue(
            professionalId
        );

        component.save();

        expect(service.create).not.toHaveBeenCalled();
    });

    it('should load existing weekly hours', () => {

        routeParams = {
            id: hoursId
        };

        initialize();

        expect(component.editing()).toBe(true);

        expect(service.get)
            .toHaveBeenCalledWith(hoursId);

        expect(component.form.getRawValue()).toEqual({

            professionalId: '',

            dayOfWeek: 'MONDAY',

            start: '09:00:00',

            end: '18:00:00'

        });

        expect(
            component.form.controls.professionalId.disabled
        ).toBe(true);
    });

    it('should update only mutable fields', () => {

        routeParams = {
            id: hoursId
        };

        initialize();

        component.form.patchValue({

            dayOfWeek: 'TUESDAY',

            start: '10:00',

            end: '16:00'

        });

        component.save();

        expect(service.update).toHaveBeenCalledWith(

            hoursId,

            {

                dayOfWeek: 'TUESDAY',

                start: '10:00:00',

                end: '16:00:00'

            }
        );

        expect(service.create).not.toHaveBeenCalled();
    });

    it('should preserve professional scope during editing', () => {

        routeParams = {
            id: hoursId
        };

        service.get.mockReturnValue(
            of({
                ...hours,
                professionalId
            })
        );

        initialize();

        expect(
            component.form.controls.professionalId.value
        ).toBe(professionalId);

        expect(
            component.form.controls.professionalId.disabled
        ).toBe(true);

        expect(professionalService.list)
            .not.toHaveBeenCalled();
    });

    it('should reject programmatic scope changes', () => {

        routeParams = {
            id: hoursId
        };

        initialize();

        component.form.controls.professionalId.setValue(
            professionalId
        );

        component.save();

        expect(service.update).not.toHaveBeenCalled();

        expect(component.error())
            .toContain('Não é permitido alterar');
    });

    it('should reject invalid route identifier', () => {

        routeParams = {
            id: 'invalid'
        };

        initialize();

        expect(component.ready()).toBe(false);

        expect(service.get).not.toHaveBeenCalled();
    });

    it('should reject inverted weekly hours', () => {

        initialize();

        component.form.patchValue({

            start: '18:00',

            end: '09:00'

        });

        component.save();

        expect(component.form.invalid).toBe(true);

        expect(service.create).not.toHaveBeenCalled();
    });

    it('should reject equal start and end times', () => {

        initialize();

        component.form.patchValue({

            start: '09:00',

            end: '09:00'

        });

        component.save();

        expect(service.create).not.toHaveBeenCalled();
    });

    it('should reject empty start time', () => {

        initialize();

        component.form.controls.start.setValue('');

        component.save();

        expect(service.create).not.toHaveBeenCalled();
    });

    it('should prevent duplicate submissions', () => {

        const pending = new Subject<WeeklyHours>();

        service.create.mockReturnValue(pending);

        initialize();

        component.save();

        component.save();

        expect(service.create)
            .toHaveBeenCalledTimes(1);

        expect(component.saving()).toBe(true);

        pending.next(hours);

        pending.complete();

        expect(component.saving()).toBe(false);
    });

    it('should preserve form after booking conflict', () => {

        service.create.mockReturnValue(

            throwError(() => new HttpErrorResponse({
                status: 409
            }))
        );

        initialize();

        component.save();

        expect(component.error()).toBeTruthy();

        expect(component.ready()).toBe(true);

        expect(component.form.enabled).toBe(true);

        expect(navigate).not.toHaveBeenCalled();
    });

    it('should prevent save after session generation changes', () => {

        initialize();

        auth.generation.mockReturnValue(2);

        component.save();

        expect(service.create).not.toHaveBeenCalled();

        expect(component.ready()).toBe(false);

        expect(component.professionals()).toEqual([]);

        expect(component.form.disabled).toBe(true);
    });

    it('should discard successful response after session change', () => {

        const pending = new Subject<WeeklyHours>();

        service.create.mockReturnValue(pending);

        initialize();

        component.save();

        auth.generation.mockReturnValue(2);

        pending.next(hours);

        pending.complete();

        expect(navigate).not.toHaveBeenCalled();

        expect(component.ready()).toBe(false);
    });

    it('should discard late errors after session change', () => {

        const pending = new Subject<WeeklyHours>();

        service.create.mockReturnValue(pending);

        initialize();

        component.save();

        auth.generation.mockReturnValue(2);

        pending.error(
            new HttpErrorResponse({
                status: 409
            })
        );

        expect(component.error())
            .toContain('sessão administrativa');

        expect(component.ready()).toBe(false);
    });

    it('should reject initialization without authenticated session', () => {

        auth.isAuthenticated.mockReturnValue(false);

        initialize();

        expect(component.ready()).toBe(false);

        expect(professionalService.list)
            .not.toHaveBeenCalled();

        expect(service.get).not.toHaveBeenCalled();
    });

    it('should navigate back on cancellation', () => {

        initialize();

        component.cancel();

        expect(navigate).toHaveBeenCalledWith([
            '/admin/availability/weekly-hours'
        ]);
    });

    it('should prevent cancellation during submission', () => {

        const pending = new Subject<WeeklyHours>();

        service.create.mockReturnValue(pending);

        initialize();

        component.save();

        component.cancel();

        expect(navigate).not.toHaveBeenCalled();

        pending.complete();
    });

    it('should render creation heading', () => {

        initialize();

        const element =
            fixture.nativeElement as HTMLElement;

        expect(
            element.querySelector('h1')?.textContent
        ).toContain('Novo horário semanal');
    });

    it('should render editing heading', () => {

        routeParams = {
            id: hoursId
        };

        initialize();

        const element =
            fixture.nativeElement as HTMLElement;

        expect(
            element.querySelector('h1')?.textContent
        ).toContain('Editar horário semanal');
    });


    it('should deny creation form without management permission', () => {
        granted.set(AUTH_READ_ONLY);
        initialize();

        component.save();

        expect(component.ready()).toBe(false);
        expect(component.form.disabled).toBe(true);
        expect(professionalService.list).not.toHaveBeenCalled();
        expect(service.create).not.toHaveBeenCalled();
    });

    it('should deny edit load without professionals permission', () => {
        granted.set([AUTH_READ, AUTH_MANAGE]);
        routeParams = { id: hoursId };

        initialize();

        expect(service.get).not.toHaveBeenCalled();
        expect(component.form.disabled).toBe(true);
    });

    it('should reject direct save after management revocation', () => {
        initialize();
        granted.set(AUTH_READ_ONLY);

        component.save();
        fixture.detectChanges();

        expect(service.create).not.toHaveBeenCalled();
        expect(component.ready()).toBe(false);
        expect(fixture.nativeElement.querySelector('form')).toBeNull();
    });

    it('should discard delayed save after permission revocation', () => {
        const pending = new Subject<WeeklyHours>();

        service.create.mockReturnValue(pending);

        initialize();
        component.save();

        expect(service.create).toHaveBeenCalledOnce();

        permissionReady.set(false);

        pending.next(hours);
        pending.complete();

        expect(navigate).not.toHaveBeenCalled();
        expect(component.form.disabled).toBe(true);
    });
});
