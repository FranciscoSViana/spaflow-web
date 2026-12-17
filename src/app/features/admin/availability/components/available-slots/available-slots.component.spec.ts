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
    Professional
} from '../../../professionals/models/professional.model';

import {
    ProfessionalService
} from '../../../professionals/services/professional.service';

import {
    AvailableSlot
} from '../../models/available-slot.model';

import {
    AvailabilityContextService
} from '../../services/availability-context.service';

import {
    AvailableSlotsService
} from '../../services/available-slots.service';

import {
    currentAvailabilityLocalDate
} from '../../utils/availability-date.util';

import {
    AvailableSlotsComponent
} from './available-slots.component';

describe('AvailableSlotsComponent', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const professionalId =
        '33333333-3333-4333-8333-333333333333';

    const secondProfessionalId =
        '44444444-4444-4444-8444-444444444444';

    const inactiveProfessionalId =
        '55555555-5555-4555-8555-555555555555';

    const timezone = 'America/Sao_Paulo';

    const professional: Professional = {

        id: professionalId,

        fullName: 'Ana Oliveira',

        email: null,

        phone: null,

        biography: null,

        status: 'ACTIVE',

        publicVisible: true,

        createdAt: '2026-12-01T12:00:00Z',

        updatedAt: '2026-12-01T12:00:00Z'
    };

    const secondProfessional: Professional = {

        ...professional,

        id: secondProfessionalId,

        fullName: 'Maria Silva'
    };

    const inactiveProfessional: Professional = {

        ...professional,

        id: inactiveProfessionalId,

        fullName: 'Profissional inativo',

        status: 'INACTIVE'
    };

    const slots: readonly AvailableSlot[] = [

        {
            start: '2026-12-18T09:00:00-03:00',

            end: '2026-12-18T10:00:00-03:00'
        },

        {
            start: '2026-12-18T09:15:00-03:00',

            end: '2026-12-18T10:15:00-03:00'
        }
    ];

    const user = vi.fn();

    const isAuthenticated = vi.fn();

    const generation = vi.fn();

    const getContext = vi.fn();

    const listProfessionals = vi.fn();

    const listSlots = vi.fn();

    let fixture:
        ComponentFixture<AvailableSlotsComponent>;

    let component: AvailableSlotsComponent;

    function page(
        content: readonly Professional[],
        number: number = 0,
        totalPages: number = 1
    ) {

        return {

            content,

            totalElements: content.length,

            totalPages,

            number,

            size: 20,

            numberOfElements: content.length,

            first: number === 0,

            last: number + 1 >= totalPages,

            empty: content.length === 0
        };
    }

    function initialize(): void {

        fixture.detectChanges();
    }

    function selectProfessional(): void {

        component.changeProfessional(
            professionalId
        );
    }

    function prepareSearch(): void {

        initialize();

        selectProfessional();

        component.form.controls.date
            .setValue('2026-12-18');
    }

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

        user.mockReturnValue({

            tenantId,

            userId
        });

        isAuthenticated.mockReturnValue(true);

        generation.mockReturnValue(1);

        getContext.mockReturnValue(of({

            tenantId,

            timezone
        }));

        listProfessionals.mockReturnValue(
            of(page([
                professional,
                inactiveProfessional
            ]))
        );

        listSlots.mockReturnValue(of(slots));

        await TestBed.configureTestingModule({

            declarations: [
                AvailableSlotsComponent
            ],

            imports: [

                ReactiveFormsModule,

                RouterModule
            ],

            providers: [

                provideRouter([]),

                {
                    provide: AuthService,

                    useValue: {
                        user,
                        isAuthenticated,
                        generation
                    }
                },

                {
                    provide: AvailabilityContextService,

                    useValue: {
                        get: getContext
                    }
                },

                {
                    provide: ProfessionalService,

                    useValue: {
                        list: listProfessionals
                    }
                },

                {
                    provide: AvailableSlotsService,

                    useValue: {
                        list: listSlots
                    }
                }
            ]
        }).overrideComponent(AvailableSlotsComponent, {
            set: {
                providers: [{
                    provide: TenantActionAuthorizationService,
                    useValue: actionAuthorization
                }]
            }
        }).compileComponents();

        fixture = TestBed.createComponent(
            AvailableSlotsComponent
        );

        component = fixture.componentInstance;
    });

    it('should initialize availability context', () => {

        initialize();

        expect(getContext).toHaveBeenCalledOnce();

        expect(component.ready()).toBe(true);

        expect(component.timezone()).toBe(timezone);
    });

    it('should initialize date using tenant timezone', () => {

        initialize();

        expect(component.form.controls.date.value)
            .toBe(
                currentAvailabilityLocalDate(timezone)
            );
    });

    it('should initialize default duration and buffers', () => {

        initialize();

        expect(component.form.getRawValue())
            .toMatchObject({

                durationMinutes: 60,

                bufferBeforeMinutes: 0,

                bufferAfterMinutes: 0,

                stepMinutes: 15
            });
    });

    it('should not query slots automatically', () => {

        initialize();

        expect(listSlots).not.toHaveBeenCalled();
    });

    it('should load first professional page', () => {

        initialize();

        expect(listProfessionals)
            .toHaveBeenCalledWith({

                page: 0,

                size: 20
            });
    });

    it('should display only active professionals', () => {

        initialize();

        expect(component.professionals())
            .toEqual([professional]);
    });

    it('should select active professional', () => {

        initialize();

        selectProfessional();

        expect(component.selectedProfessional())
            .toEqual(professional);
    });

    it('should reject inactive professional selection', () => {

        initialize();

        component.changeProfessional(
            inactiveProfessionalId
        );

        expect(component.selectedProfessional())
            .toBeNull();

        expect(component.error()).not.toBe('');
    });

    it('should reject unknown professional selection', () => {

        initialize();

        component.changeProfessional(
            secondProfessionalId
        );

        expect(component.selectedProfessional())
            .toBeNull();
    });

    it('should clear professional selection', () => {

        initialize();

        selectProfessional();

        component.changeProfessional('');

        expect(component.selectedProfessional())
            .toBeNull();

        expect(
            component.form.controls.professionalId.value
        ).toBe('');
    });

    it('should preserve selection across pages', () => {

        listProfessionals.mockReturnValueOnce(
            of(page([professional], 0, 2))
        );

        initialize();

        selectProfessional();

        listProfessionals.mockReturnValueOnce(
            of(page([secondProfessional], 1, 2))
        );

        component.nextProfessionalPage();

        expect(component.professionalPage()).toBe(1);

        expect(component.professionalOptions())
            .toEqual([
                professional,
                secondProfessional
            ]);

        expect(component.selectedProfessional())
            .toEqual(professional);
    });

    it('should clear selection when professional becomes inactive', () => {

        initialize();

        selectProfessional();

        listProfessionals.mockReturnValueOnce(
            of(page([{

                ...professional,

                status: 'INACTIVE'
            }]))
        );

        component.loadProfessionals(0);

        expect(component.selectedProfessional())
            .toBeNull();

        expect(
            component.form.controls.professionalId.value
        ).toBe('');
    });

    it('should not navigate before first professional page', () => {

        initialize();

        component.previousProfessionalPage();

        expect(listProfessionals)
            .toHaveBeenCalledOnce();
    });

    it('should not navigate beyond last professional page', () => {

        initialize();

        component.nextProfessionalPage();

        expect(listProfessionals)
            .toHaveBeenCalledOnce();
    });

    it('should calculate occupied duration', () => {

        initialize();

        component.form.patchValue({

            durationMinutes: 60,

            bufferBeforeMinutes: 10,

            bufferAfterMinutes: 15
        });

        expect(component.occupiedMinutes())
            .toBe(85);
    });

    it('should query available slots with explicit parameters', () => {

        prepareSearch();

        component.form.patchValue({

            durationMinutes: 60,

            bufferBeforeMinutes: 10,

            bufferAfterMinutes: 15,

            stepMinutes: 20
        });

        component.search();

        expect(listSlots).toHaveBeenCalledWith({

            professionalId,

            date: '2026-12-18',

            durationMinutes: 60,

            bufferBeforeMinutes: 10,

            bufferAfterMinutes: 15,

            stepMinutes: 20
        });
    });

    it('should display returned slots', () => {

        prepareSearch();

        component.search();

        expect(component.slots()).toEqual(slots);

        expect(component.slotCount()).toBe(2);

        expect(component.searched()).toBe(true);
    });

    it('should preserve successful query parameters', () => {

        prepareSearch();

        component.search();

        expect(component.lastQuery())
            .toMatchObject({

                professionalId,

                date: '2026-12-18'
            });

        expect(
            Object.isFrozen(component.lastQuery())
        ).toBe(true);
    });

    it('should support empty result', () => {

        listSlots.mockReturnValue(of([]));

        prepareSearch();

        component.search();

        expect(component.searched()).toBe(true);

        expect(component.slotCount()).toBe(0);

        expect(component.error()).toBe('');
    });

    it('should reject search without professional', () => {

        initialize();

        component.search();

        expect(listSlots).not.toHaveBeenCalled();
    });

    it('should reject tampered professional identifier', () => {

        prepareSearch();

        component.form.controls.professionalId
            .setValue(secondProfessionalId);

        component.search();

        expect(listSlots).not.toHaveBeenCalled();
    });

    it('should reject invalid date', () => {

        prepareSearch();

        component.form.controls.date
            .setValue('2026-02-30');

        component.search();

        expect(listSlots).not.toHaveBeenCalled();
    });

    it.each([
        0,
        4,
        481,
        60.5
    ])(
        'should reject invalid duration %s',
        duration => {

            prepareSearch();

            component.form.controls.durationMinutes
                .setValue(duration);

            component.search();

            expect(listSlots)
                .not.toHaveBeenCalled();
        }
    );

    it.each([
        -1,
        241,
        10.5
    ])(
        'should reject invalid buffer %s',
        buffer => {

            prepareSearch();

            component.form.controls.bufferBeforeMinutes
                .setValue(buffer);

            component.search();

            expect(listSlots)
                .not.toHaveBeenCalled();
        }
    );

    it('should reject excessive posterior buffer', () => {

        prepareSearch();

        component.form.controls.bufferAfterMinutes
            .setValue(241);

        component.search();

        expect(listSlots).not.toHaveBeenCalled();
    });

    it.each([
        0,
        4,
        121,
        15.5
    ])(
        'should reject invalid step %s',
        step => {

            prepareSearch();

            component.form.controls.stepMinutes
                .setValue(step);

            component.search();

            expect(listSlots)
                .not.toHaveBeenCalled();
        }
    );

    it('should accept maximum occupied duration', () => {

        prepareSearch();

        component.form.patchValue({

            durationMinutes: 480,

            bufferBeforeMinutes: 240,

            bufferAfterMinutes: 240
        });

        listSlots.mockReturnValue(of([]));

        component.search();

        expect(component.occupiedMinutes())
            .toBe(960);

        expect(listSlots).toHaveBeenCalledOnce();
    });

    it('should prevent duplicate searches', () => {

        const pending =
            new Subject<readonly AvailableSlot[]>();

        listSlots.mockReturnValue(pending);

        prepareSearch();

        component.search();

        component.search();

        expect(listSlots).toHaveBeenCalledOnce();

        expect(component.searching()).toBe(true);

        pending.next(slots);

        pending.complete();

        expect(component.searching()).toBe(false);
    });

    it('should disable form during search', () => {

        const pending =
            new Subject<readonly AvailableSlot[]>();

        listSlots.mockReturnValue(pending);

        prepareSearch();

        component.search();

        expect(component.form.disabled).toBe(true);

        pending.next(slots);

        pending.complete();

        expect(component.form.enabled).toBe(true);
    });

    it('should invalidate results after filter change', () => {

        prepareSearch();

        component.search();

        component.form.controls.durationMinutes
            .setValue(90);

        expect(component.slots()).toEqual([]);

        expect(component.lastQuery()).toBeNull();

        expect(component.searched()).toBe(false);
    });

    it('should discard response after query revision changes', () => {

        const pending =
            new Subject<readonly AvailableSlot[]>();

        listSlots.mockReturnValue(pending);

        prepareSearch();

        component.search();

        component.form.controls.date
            .setValue('2026-12-19');

        pending.next(slots);

        pending.complete();

        expect(component.slots()).toEqual([]);

        expect(component.searched()).toBe(false);
    });

    it('should reset filters and results', () => {

        prepareSearch();

        component.search();

        component.reset();

        expect(component.slots()).toEqual([]);

        expect(component.selectedProfessional())
            .toBeNull();

        expect(component.form.getRawValue())
            .toMatchObject({

                professionalId: '',

                durationMinutes: 60,

                bufferBeforeMinutes: 0,

                bufferAfterMinutes: 0,

                stepMinutes: 15
            });
    });

    it('should handle context loading failure', () => {

        getContext.mockReturnValue(
            throwError(
                () => new Error('Context failure')
            )
        );

        initialize();

        expect(component.ready()).toBe(false);

        expect(component.form.disabled).toBe(true);

        expect(component.error()).not.toBe('');

        expect(listProfessionals)
            .not.toHaveBeenCalled();
    });

    it('should retry context loading', () => {

        getContext.mockReturnValueOnce(
            throwError(
                () => new Error('Context failure')
            )
        );

        initialize();

        component.loadContext();

        expect(component.ready()).toBe(true);

        expect(getContext).toHaveBeenCalledTimes(2);
    });

    it('should handle professional loading failure', () => {

        listProfessionals.mockReturnValue(
            throwError(
                () => new Error('Professional failure')
            )
        );

        initialize();

        expect(component.professionalError())
            .not.toBe('');

        expect(component.loadingProfessionals())
            .toBe(false);
    });

    it('should restore form after query failure', () => {

        listSlots.mockReturnValue(
            throwError(
                () => new Error('Query failure')
            )
        );

        prepareSearch();

        component.search();

        expect(component.error()).not.toBe('');

        expect(component.form.enabled).toBe(true);

        expect(component.searching()).toBe(false);

        expect(component.searched()).toBe(false);
    });

    it('should handle forbidden response', () => {

        listSlots.mockReturnValue(
            throwError(
                () => new HttpErrorResponse({

                    status: 403,

                    statusText: 'Forbidden'
                })
            )
        );

        prepareSearch();

        component.search();

        expect(component.error()).not.toBe('');

        expect(component.slots()).toEqual([]);
    });

    it('should reject unauthenticated initialization', () => {

        isAuthenticated.mockReturnValue(false);

        initialize();

        expect(getContext).not.toHaveBeenCalled();

        expect(component.ready()).toBe(false);
    });

    it('should reject search after session generation changes', () => {

        prepareSearch();

        generation.mockReturnValue(2);

        component.search();

        expect(listSlots).not.toHaveBeenCalled();

        expect(component.ready()).toBe(false);
    });

    it('should discard delayed slots after logout', () => {

        const pending =
            new Subject<readonly AvailableSlot[]>();

        listSlots.mockReturnValue(pending);

        prepareSearch();

        component.search();

        isAuthenticated.mockReturnValue(false);

        pending.next(slots);

        pending.complete();

        expect(component.slots()).toEqual([]);

        expect(component.ready()).toBe(false);

        expect(component.form.disabled).toBe(true);
    });

    it('should discard delayed slots after tenant change', () => {

        const pending =
            new Subject<readonly AvailableSlot[]>();

        listSlots.mockReturnValue(pending);

        prepareSearch();

        component.search();

        user.mockReturnValue({

            tenantId: secondProfessionalId,

            userId
        });

        pending.next(slots);

        pending.complete();

        expect(component.slots()).toEqual([]);

        expect(component.ready()).toBe(false);
    });

    it('should discard delayed professional page after logout', () => {

        const pending =
            new Subject<ReturnType<typeof page>>();

        listProfessionals.mockReturnValue(pending);

        initialize();

        isAuthenticated.mockReturnValue(false);

        pending.next(page([professional]));

        pending.complete();

        expect(component.professionals())
            .toEqual([]);

        expect(component.ready()).toBe(false);
    });

    it('should format slot in tenant timezone', () => {

        initialize();

        const formatted =
            component.formatSlotInstant(
                '2026-12-18T12:00:00Z'
            );

        expect(formatted).toContain('09:00');
    });

    it('should render available slots in template', () => {

        prepareSearch();

        component.search();

        fixture.detectChanges();

        const element: HTMLElement =
            fixture.nativeElement;

        expect(
            element.querySelectorAll('.slot-card').length
        ).toBe(2);
    });

    it('should render empty state in template', () => {

        listSlots.mockReturnValue(of([]));

        prepareSearch();

        component.search();

        fixture.detectChanges();

        const element: HTMLElement =
            fixture.nativeElement;

        expect(
            element.querySelector('.empty-state')
        ).not.toBeNull();
    });


    it('should deny consultation without professionals permission', () => {
        granted.set([AUTH_READ]);

        initialize();

        expect(getContext).not.toHaveBeenCalled();
        expect(listProfessionals).not.toHaveBeenCalled();
        expect(component.form.disabled).toBe(true);
    });

    it('should deny initialization while permissions are unavailable', () => {
        permissionReady.set(false);

        initialize();

        expect(getContext).not.toHaveBeenCalled();
        expect(component.canAccess()).toBe(false);
    });

    it('should allow slot consultation without management permission', () => {
        granted.set(AUTH_READ_ONLY);

        prepareSearch();
        component.search();

        expect(component.canAccess()).toBe(true);
        expect(listSlots).toHaveBeenCalledOnce();
    });

    it('should discard delayed slot results after permission revocation', () => {
        const pending = new Subject<readonly AvailableSlot[]>();

        listSlots.mockReturnValue(pending);

        prepareSearch();
        component.search();

        granted.set([]);
        fixture.detectChanges();

        granted.set(AUTH_ALL);

        pending.next(slots);
        pending.complete();

        expect(component.slots()).toEqual([]);
        expect(component.canAccess()).toBe(false);

        component.search();

        expect(listSlots).toHaveBeenCalledOnce();
    });
});
