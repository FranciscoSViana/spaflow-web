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
    convertToParamMap
} from '@angular/router';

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
    AvailabilityContextService
} from '../../services/availability-context.service';

import {
    TimeBlockService
} from '../../services/time-block.service';

import {
    TimeBlock
} from '../../models/time-block.model';

import {
    TimeBlockFormComponent
} from './time-block-form.component';

describe('TimeBlockFormComponent', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const professionalId =
        '33333333-3333-4333-8333-333333333333';

    const blockId =
        '44444444-4444-4444-8444-444444444444';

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

    let block: TimeBlock;

    let fixture: ComponentFixture<TimeBlockFormComponent>;

    let component: TimeBlockFormComponent;

    const user = vi.fn();

    const isAuthenticated = vi.fn();

    const generation = vi.fn();

    const getContext = vi.fn();

    const getBlock = vi.fn();

    const createBlock = vi.fn();

    const updateBlock = vi.fn();

    const getProfessional = vi.fn();

    const listProfessionals = vi.fn();

    const navigate = vi.fn();

    const route = {

        snapshot: {

            paramMap: convertToParamMap({}),

            queryParamMap: convertToParamMap({})
        }
    };

    function initialize(): void {

        fixture.detectChanges();
    }

    function editMode(): void {

        route.snapshot.paramMap =
            convertToParamMap({

                id: blockId
            });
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

        route.snapshot.paramMap =
            convertToParamMap({});

        route.snapshot.queryParamMap =
            convertToParamMap({});

        const start =
            Math.ceil(
                (Date.now() + 48 * 60 * 60 * 1000)
                / 1000
            ) * 1000;

        block = {

            id: blockId,

            tenantId,

            professionalId: null,

            start: new Date(start).toISOString(),

            end: new Date(
                start + 60 * 60 * 1000
            ).toISOString(),

            reason: 'Manutenção',

            cancelledAt: null,

            cancelledBy: null
        };

        user.mockReturnValue({

            tenantId,

            userId
        });

        isAuthenticated.mockReturnValue(true);

        generation.mockReturnValue(1);

        getContext.mockReturnValue(of({

            tenantId,

            timezone: 'America/Sao_Paulo'
        }));

        getBlock.mockReturnValue(of(block));

        createBlock.mockReturnValue(of(block));

        updateBlock.mockReturnValue(of(block));

        getProfessional.mockReturnValue(
            of(professional)
        );

        listProfessionals.mockReturnValue(of({

            content: [professional],

            totalElements: 1,

            totalPages: 1,

            number: 0,

            size: 20,

            numberOfElements: 1,

            first: true,

            last: true,

            empty: false
        }));

        navigate.mockResolvedValue(true);

        await TestBed.configureTestingModule({

            declarations: [
                TimeBlockFormComponent
            ],

            imports: [
                ReactiveFormsModule
            ],

            providers: [

                {
                    provide: ActivatedRoute,

                    useValue: route
                },

                {
                    provide: Router,

                    useValue: {
                        navigate
                    }
                },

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
                    provide: TimeBlockService,

                    useValue: {
                        get: getBlock,
                        create: createBlock,
                        update: updateBlock
                    }
                },

                {
                    provide: ProfessionalService,

                    useValue: {
                        get: getProfessional,
                        list: listProfessionals
                    }
                }
            ]
        }).overrideComponent(TimeBlockFormComponent, {
            set: {
                providers: [{
                    provide: TenantActionAuthorizationService,
                    useValue: actionAuthorization
                }]
            }
        }).compileComponents();

        fixture = TestBed.createComponent(
            TimeBlockFormComponent
        );

        component = fixture.componentInstance;
    });

    it('should initialize creation form', () => {

        initialize();

        expect(component.ready()).toBe(true);

        expect(component.editing()).toBe(false);

        expect(component.timezone())
            .toBe('America/Sao_Paulo');

        expect(component.form.enabled).toBe(true);
    });

    it('should load professionals on creation', () => {

        initialize();

        expect(listProfessionals)
            .toHaveBeenCalledWith({

                page: 0,

                size: 20
            });
    });

    it('should create establishment block', () => {

        initialize();

        component.save();

        expect(createBlock).toHaveBeenCalledWith(
            expect.objectContaining({

                professionalId: null,

                reason: null
            })
        );

        expect(navigate).toHaveBeenCalledWith([
            '/admin/availability/blocks'
        ]);
    });

    it('should create individual block', () => {

        initialize();

        component.changeProfessional(professionalId);

        component.save();

        expect(createBlock).toHaveBeenCalledWith(
            expect.objectContaining({
                professionalId
            })
        );
    });

    it('should load professional from query parameter', () => {

        route.snapshot.queryParamMap =
            convertToParamMap({
                professionalId
            });

        initialize();

        expect(getProfessional)
            .toHaveBeenCalledWith(professionalId);

        expect(
            component.form.controls.professionalId.value
        ).toBe(professionalId);
    });

    it('should reject inactive initial professional', () => {

        route.snapshot.queryParamMap =
            convertToParamMap({
                professionalId
            });

        getProfessional.mockReturnValue(of({

            ...professional,

            status: 'INACTIVE'
        }));

        initialize();

        expect(component.ready()).toBe(false);

        expect(component.error()).not.toBe('');
    });

    it('should reject invalid block identifier', () => {

        route.snapshot.paramMap =
            convertToParamMap({

                id: 'invalid'
            });

        initialize();

        expect(getBlock).not.toHaveBeenCalled();

        expect(component.ready()).toBe(false);
    });

    it('should initialize edit form', () => {

        editMode();

        initialize();

        expect(getBlock)
            .toHaveBeenCalledWith(blockId);

        expect(component.editing()).toBe(true);

        expect(component.ready()).toBe(true);

        expect(component.form.controls.reason.value)
            .toBe('Manutenção');
    });

    it('should disable scope field during editing', () => {

        editMode();

        initialize();

        expect(
            component.form.controls.professionalId.disabled
        ).toBe(true);
    });

    it('should update without sending professional identifier', () => {

        editMode();

        initialize();

        component.form.controls.reason
            .setValue('Novo motivo');

        component.save();

        expect(updateBlock).toHaveBeenCalledWith(
            blockId,
            {
                start: block.start,
                end: block.end,
                reason: 'Novo motivo'
            }
        );

        expect(createBlock).not.toHaveBeenCalled();
    });

    it('should preserve original instant precision', () => {

        const preciseBlock: TimeBlock = {

            ...block,

            start: block.start.replace(
                '.000Z',
                '.123456Z'
            )
        };

        getBlock.mockReturnValue(of(preciseBlock));

        editMode();

        initialize();

        component.save();

        expect(updateBlock).toHaveBeenCalledWith(
            blockId,
            expect.objectContaining({

                start: preciseBlock.start
            })
        );
    });

    it('should reject tampered scope during editing', () => {

        editMode();

        initialize();

        component.form.controls.professionalId
            .setValue(professionalId);

        component.save();

        expect(updateBlock).not.toHaveBeenCalled();

        expect(component.error()).not.toBe('');
    });

    it('should reject started block', () => {

        getBlock.mockReturnValue(of({

            ...block,

            start: new Date(
                Date.now() - 60_000
            ).toISOString()
        }));

        editMode();

        initialize();

        expect(component.ready()).toBe(false);

        expect(component.form.disabled).toBe(true);
    });

    it('should reject cancelled block', () => {

        getBlock.mockReturnValue(of({

            ...block,

            cancelledAt: new Date().toISOString(),

            cancelledBy: userId
        }));

        editMode();

        initialize();

        expect(component.ready()).toBe(false);
    });

    it('should reject ended block', () => {

        getBlock.mockReturnValue(of({

            ...block,

            start: new Date(
                Date.now() - 120_000
            ).toISOString(),

            end: new Date(
                Date.now() - 60_000
            ).toISOString()
        }));

        editMode();

        initialize();

        expect(component.ready()).toBe(false);
    });

    it('should reject equal start and end', () => {

        initialize();

        component.form.controls.end.setValue(
            component.form.controls.start.value
        );

        component.save();

        expect(createBlock).not.toHaveBeenCalled();

        expect(component.error()).not.toBe('');
    });

    it('should reject inverted period', () => {

        initialize();

        component.form.controls.end
            .setValue('2000-01-01T09:00:00');

        component.save();

        expect(createBlock).not.toHaveBeenCalled();
    });

    it('should reject empty start', () => {

        initialize();

        component.form.controls.start.setValue('');

        component.save();

        expect(createBlock).not.toHaveBeenCalled();
    });

    it('should reject past start', () => {

        initialize();

        component.form.controls.start
            .setValue('2000-01-01T09:00:00');

        component.save();

        expect(createBlock).not.toHaveBeenCalled();
    });

    it('should reject reason exceeding maximum length', () => {

        initialize();

        component.form.controls.reason
            .setValue('a'.repeat(256));

        component.save();

        expect(createBlock).not.toHaveBeenCalled();
    });

    it('should trim reason before sending', () => {

        initialize();

        component.form.controls.reason
            .setValue('  Manutenção  ');

        component.save();

        expect(createBlock).toHaveBeenCalledWith(
            expect.objectContaining({

                reason: 'Manutenção'
            })
        );
    });

    it('should convert blank reason to null', () => {

        initialize();

        component.form.controls.reason
            .setValue('   ');

        component.save();

        expect(createBlock).toHaveBeenCalledWith(
            expect.objectContaining({

                reason: null
            })
        );
    });

    it('should reject unknown professional', () => {

        initialize();

        component.form.controls.professionalId
            .setValue(blockId);

        component.save();

        expect(createBlock).not.toHaveBeenCalled();
    });

    it('should prevent duplicate submission', () => {

        const pending = new Subject<TimeBlock>();

        createBlock.mockReturnValue(pending);

        initialize();

        component.save();

        component.save();

        expect(createBlock).toHaveBeenCalledOnce();

        pending.next(block);

        pending.complete();
    });

    it('should restore form after submission failure', () => {

        createBlock.mockReturnValue(
            throwError(() => new Error('Failure'))
        );

        initialize();

        component.save();

        expect(component.saving()).toBe(false);

        expect(component.form.enabled).toBe(true);

        expect(component.error()).not.toBe('');

        expect(navigate).not.toHaveBeenCalled();
    });

    it('should prevent save after timezone failure', () => {

        getContext.mockReturnValue(
            throwError(() => new Error('Failure'))
        );

        initialize();

        component.save();

        expect(component.ready()).toBe(false);

        expect(createBlock).not.toHaveBeenCalled();
    });

    it('should prevent requests without authenticated session', () => {

        isAuthenticated.mockReturnValue(false);

        initialize();

        expect(getContext).not.toHaveBeenCalled();

        expect(component.form.disabled).toBe(true);
    });

    it('should reject save after session change', () => {

        initialize();

        generation.mockReturnValue(2);

        component.save();

        expect(createBlock).not.toHaveBeenCalled();

        expect(component.ready()).toBe(false);

        expect(component.form.controls.start.value)
            .toBe('');
    });

    it('should discard delayed save after logout', () => {

        const pending = new Subject<TimeBlock>();

        createBlock.mockReturnValue(pending);

        initialize();

        component.save();

        isAuthenticated.mockReturnValue(false);

        pending.next(block);

        pending.complete();

        expect(navigate).not.toHaveBeenCalled();

        expect(component.ready()).toBe(false);
    });

    it('should navigate back without saving', () => {

        initialize();

        component.cancel();

        expect(navigate).toHaveBeenCalledWith([
            '/admin/availability/blocks'
        ]);

        expect(createBlock).not.toHaveBeenCalled();
    });


    it('should deny block creation without management permission', () => {
        granted.set(AUTH_READ_ONLY);
        initialize();

        component.save();

        expect(getContext).not.toHaveBeenCalled();
        expect(createBlock).not.toHaveBeenCalled();
        expect(component.form.disabled).toBe(true);
    });

    it('should deny block editing without professionals permission', () => {
        granted.set([AUTH_READ, AUTH_MANAGE]);

        editMode();
        initialize();

        expect(getBlock).not.toHaveBeenCalled();
        expect(updateBlock).not.toHaveBeenCalled();
        expect(component.form.disabled).toBe(true);
    });

    it('should reject direct save after management revocation', () => {
        initialize();
        granted.set(AUTH_READ_ONLY);

        component.save();
        fixture.detectChanges();

        expect(createBlock).not.toHaveBeenCalled();
        expect(component.ready()).toBe(false);
        expect(fixture.nativeElement.querySelector('form')).toBeNull();
    });

    it('should discard delayed block save after permission revocation', () => {
        const pending = new Subject<TimeBlock>();

        createBlock.mockReturnValue(pending);

        initialize();
        component.save();

        expect(createBlock).toHaveBeenCalledOnce();

        permissionReady.set(false);

        pending.next(block);
        pending.complete();

        expect(navigate).not.toHaveBeenCalled();
        expect(component.ready()).toBe(false);
    });
});
