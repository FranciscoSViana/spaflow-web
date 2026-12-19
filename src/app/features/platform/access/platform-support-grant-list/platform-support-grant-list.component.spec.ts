import { PlatformRecordPickerComponent } from '../components/platform-record-picker/platform-record-picker.component';
import {
    signal
} from '@angular/core';

import {
    CommonModule
} from '@angular/common';

import {
    HttpErrorResponse
} from '@angular/common/http';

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
    of,
    Subject,
    throwError
} from 'rxjs';

import {
    describe,
    beforeEach,
    afterEach,
    expect,
    it,
    vi
} from 'vitest';

import {
    PlatformSupportGrantListComponent
} from './platform-support-grant-list.component';

import {
    PlatformAccessSessionService,
    PlatformAccessSessionSnapshot
} from '../platform-access-session.service';

import {
    PlatformAccessContext
} from '../../../access/models/access-context.model';

import {
    SupportGrant
} from '../../../access/models/support-grant.model';

import {
    SupportGrantPermissionCatalog
} from '../../../access/models/support-grant-permission.model';

import {
    CreateSupportGrantRequest,
    SupportGrantQueryRequest
} from '../../../access/requests/support-grant.request';

import {
    SupportGrantPageResponse
} from '../../../access/responses/support-grant.response';

import {
    SupportGrantService
} from '../../../access/services/support-grant.service';

describe('PlatformSupportGrantListComponent', () => {

    const ownerId =
        '11111111-1111-4111-8111-111111111111';

    const beneficiaryId =
        '22222222-2222-4222-8222-222222222222';

    const tenantId =
        '33333333-3333-4333-8333-333333333333';

    const grantId =
        '44444444-4444-4444-8444-444444444444';

    const otherOwnerId =
        '55555555-5555-4555-8555-555555555555';

    const context: PlatformAccessContext = {
        authenticationContext: 'PLATFORM'
    };

    const catalog: SupportGrantPermissionCatalog = [

        {
            code: 'tenant.bookings.read',
            description: 'Consultar agendamentos'
        },

        {
            code: 'tenant.services.read',
            description: 'Consultar serviços'
        },

        {
            code: 'tenant.settings.read',
            description: 'Consultar configurações'
        }
    ];

    const sessionState =
        signal<PlatformAccessSessionSnapshot | null>(null);

    let fixture:
        ComponentFixture<PlatformSupportGrantListComponent>;

    let component:
        PlatformSupportGrantListComponent;

    function createGrant(
        overrides: Partial<SupportGrant> = {}
    ): SupportGrant {

        return {

            id: grantId,

            userId: beneficiaryId,

            tenantId,

            grantedBy: ownerId,

            reason: 'Atendimento técnico autorizado',

            createdAt: new Date(
                Date.now() - 60_000
            ).toISOString(),

            expiresAt: new Date(
                Date.now() + 3_600_000
            ).toISOString(),

            revokedAt: null,

            status: 'ACTIVE',

            permissionCodes: [
                'tenant.bookings.read'
            ],

            ...overrides
        };
    }

    function createPage(
        grants: readonly SupportGrant[] = []
    ): SupportGrantPageResponse {

        return {

            content: grants,

            page: 0,

            size: 20,

            totalElements: grants.length,

            totalPages: grants.length > 0 ? 1 : 0
        };
    }

    function grantFromRequest(
        request: CreateSupportGrantRequest,
        overrides: Partial<SupportGrant> = {}
    ): SupportGrant {

        return createGrant({

            userId: request.userId,

            tenantId: request.tenantId,

            reason: request.reason,

            expiresAt: request.expiresAt,

            createdAt: new Date().toISOString(),

            permissionCodes: [...request.permissionCodes],

            ...overrides
        });
    }

    const findAllowedPermissions = vi.fn(
        (_context: PlatformAccessContext) =>
            of(catalog)
    );

    const findAll = vi.fn(
        (
            _context: PlatformAccessContext,
            _query: SupportGrantQueryRequest
        ) => of(createPage())
    );

    const findById = vi.fn(
        (
            _context: PlatformAccessContext,
            _id: string
        ) => of(createGrant())
    );

    const create = vi.fn(
        (
            _context: PlatformAccessContext,
            request: CreateSupportGrantRequest
        ) => of(grantFromRequest(request))
    );

    const revoke = vi.fn(
        (
            _context: PlatformAccessContext,
            _id: string
        ) => of(void 0)
    );

    const sessions = {

        context,

        capture: () => sessionState(),

        isCurrent: (
            snapshot: PlatformAccessSessionSnapshot | null
        ): boolean => {

            const current = sessionState();

            return current !== null

                && snapshot !== null

                && current.userId === snapshot.userId

                && current.generation === snapshot.generation;
        },

        isCurrentUser: (userId: string): boolean => {

            return sessionState()?.userId.toLowerCase()
                === userId.toLowerCase();
        }
    };

    beforeEach(async () => {

        vi.resetAllMocks();

        sessionState.set({
            userId: ownerId,
            generation: 1
        });

        findAllowedPermissions.mockReturnValue(
            of(catalog)
        );

        findAll.mockImplementation(
            (_context, query) => of({

                ...createPage(),

                page: query.page,

                size: query.size
            })
        );

        findById.mockImplementation(
            () => of(createGrant())
        );

        create.mockImplementation(
            (_context, request) =>
                of(grantFromRequest(request))
        );

        revoke.mockReturnValue(of(void 0));

        await TestBed.configureTestingModule({

            declarations: [
                PlatformSupportGrantListComponent,
                PlatformRecordPickerComponent
            ],

            imports: [
                CommonModule,
                ReactiveFormsModule,
                RouterModule
            ],

            providers: [

                provideRouter([]),

                {
                    provide: SupportGrantService,
                    useValue: {
                        findAllowedPermissions,
                        findAll,
                        findById,
                        create,
                        revoke
                    }
                },

                {
                    provide: PlatformAccessSessionService,
                    useValue: sessions
                }
            ]

        }).compileComponents();

        fixture = TestBed.createComponent(
            PlatformSupportGrantListComponent
        );

        component = fixture.componentInstance;
    });

    afterEach(() => {

        fixture.destroy();

        vi.restoreAllMocks();
    });

    function initialize(): void {

        fixture.detectChanges();

        TestBed.tick();

        fixture.detectChanges();
    }

    function fillForm(
        overrides: Partial<{
            userId: string;
            tenantId: string;
            durationHours: number;
            reason: string;
        }> = {}
    ): void {

        component.openCreate();

        fixture.detectChanges();

        component.createForm.setValue({

            userId: beneficiaryId,

            tenantId,

            durationHours: 2,

            reason: 'Atendimento técnico autorizado',

            ...overrides
        });
    }

    function prepareValidCreate(): void {

        fillForm();

        component.togglePermission(
            'tenant.bookings.read',
            true
        );

        component.prepareCreate();
    }

    function getCreateRequest(): CreateSupportGrantRequest {

        const pending = component.confirmation();

        if (!pending || pending.operation.type !== 'CREATE') {

            throw new Error(
                'Confirmação de criação não encontrada.'
            );
        }

        return pending.operation.request;
    }

    describe('Initialization and session isolation', () => {

        it('should create the component', () => {

            initialize();

            expect(component).toBeTruthy();
        });

        it('should load grants and permissions with PLATFORM context', () => {

            initialize();

            expect(findAll).toHaveBeenCalledExactlyOnceWith(
                context,
                {
                    page: 0,
                    size: 20
                }
            );

            expect(
                findAllowedPermissions
            ).toHaveBeenCalledExactlyOnceWith(context);
        });

        it('should not load data without a valid platform session', () => {

            sessionState.set(null);

            initialize();

            expect(findAll).not.toHaveBeenCalled();

            expect(
                findAllowedPermissions
            ).not.toHaveBeenCalled();

            expect(component.sessionValid()).toBe(false);

            expect(component.canCreate()).toBe(false);
        });

        it('should clear selection when the session generation changes', () => {

            initialize();

            fillForm();

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            sessionState.set({
                userId: ownerId,
                generation: 2
            });

            TestBed.tick();

            fixture.detectChanges();

            expect(
                component.selectedPermissionCodes()
            ).toEqual([]);

            expect(component.creating()).toBe(false);

            expect(
                findAllowedPermissions
            ).toHaveBeenCalledTimes(2);
        });

        it('should clear confirmation after session replacement', () => {

            initialize();

            prepareValidCreate();

            expect(component.confirmation()).not.toBeNull();

            sessionState.set({
                userId: otherOwnerId,
                generation: 2
            });

            TestBed.tick();

            fixture.detectChanges();

            expect(component.confirmation()).toBeNull();

            component.confirmOperation();

            expect(create).not.toHaveBeenCalled();
        });

        it('should discard a catalog response from an old session', () => {

            const oldCatalog =
                new Subject<SupportGrantPermissionCatalog>();

            findAllowedPermissions.mockReturnValueOnce(
                oldCatalog.asObservable()
            );

            initialize();

            sessionState.set({
                userId: otherOwnerId,
                generation: 2
            });

            TestBed.tick();

            fixture.detectChanges();

            oldCatalog.next([
                {
                    code: 'tenant.old.read',
                    description: 'Old session permission'
                }
            ]);

            expect(
                component.catalog().some(
                    permission =>
                        permission.code === 'tenant.old.read'
                )
            ).toBe(false);

            expect(component.catalog()).toEqual(catalog);
        });

        it('should clear protected data after logout', () => {

            findAll.mockReturnValueOnce(
                of(createPage([createGrant()]))
            );

            initialize();

            expect(component.grants()).toHaveLength(1);

            sessionState.set(null);

            TestBed.tick();

            fixture.detectChanges();

            expect(component.grants()).toEqual([]);

            expect(component.catalog()).toEqual([]);

            expect(component.sessionValid()).toBe(false);
        });
    });

    describe('Permission catalog', () => {

        it('should not select any permission automatically', () => {

            initialize();

            component.openCreate();

            expect(
                component.selectedPermissionCodes()
            ).toEqual([]);

            expect(component.selectionValid()).toBe(false);
        });

        it('should expose permissions supplied by the backend', () => {

            initialize();

            expect(component.catalog()).toEqual(catalog);

            expect(component.catalogAvailable()).toBe(true);
        });

        it('should accept future permission codes from the catalog', () => {

            findAllowedPermissions.mockReturnValueOnce(

                of([
                    {
                        code: 'tenant.future.read',
                        description: 'Future permission'
                    }
                ])
            );

            initialize();

            fillForm();

            component.togglePermission(
                'tenant.future.read',
                true
            );

            expect(
                component.selectedPermissionCodes()
            ).toEqual([
                'tenant.future.read'
            ]);
        });

        it('should block creation when the catalog is empty', () => {

            findAllowedPermissions.mockReturnValueOnce(
                of([])
            );

            initialize();

            expect(component.catalogAvailable()).toBe(false);

            expect(component.canCreate()).toBe(false);

            component.openCreate();

            expect(component.creating()).toBe(false);
        });

        it('should block creation while the catalog is loading', () => {

            const pending =
                new Subject<SupportGrantPermissionCatalog>();

            findAllowedPermissions.mockReturnValueOnce(
                pending.asObservable()
            );

            initialize();

            expect(component.catalogLoading()).toBe(true);

            expect(component.canCreate()).toBe(false);

            pending.next(catalog);

            expect(component.catalogLoading()).toBe(false);

            expect(component.canCreate()).toBe(true);
        });

        it('should expose catalog errors and allow a read retry', () => {

            findAllowedPermissions.mockReturnValueOnce(

                throwError(() => new HttpErrorResponse({
                    status: 503
                }))
            );

            initialize();

            expect(component.catalogError()).not.toBeNull();

            expect(component.canCreate()).toBe(false);

            component.retryCatalog();

            expect(component.catalogError()).toBeNull();

            expect(component.canCreate()).toBe(true);

            expect(
                findAllowedPermissions
            ).toHaveBeenCalledTimes(2);
        });

        it('should reject duplicate catalog permission codes', () => {

            findAllowedPermissions.mockReturnValueOnce(

                of([
                    catalog[0],
                    catalog[0]
                ])
            );

            initialize();

            expect(component.catalog()).toEqual([]);

            expect(component.catalogError()).not.toBeNull();

            expect(component.canCreate()).toBe(false);
        });

        it('should clear selected permissions when refreshing the catalog', () => {

            initialize();

            fillForm();

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            component.retryCatalog();

            expect(
                component.selectedPermissionCodes()
            ).toEqual([]);
        });

        it('should not disable revocation when catalog loading fails', () => {

            const grant = createGrant();

            findAll.mockReturnValueOnce(
                of(createPage([grant]))
            );

            findAllowedPermissions.mockReturnValueOnce(

                throwError(() => new HttpErrorResponse({
                    status: 500
                }))
            );

            initialize();

            expect(component.canCreate()).toBe(false);

            expect(component.canRevoke(grant)).toBe(true);
        });
    });

    describe('Permission selection', () => {

        beforeEach(() => {

            initialize();

            fillForm();
        });

        it('should select an allowed permission', () => {

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            expect(
                component.selectedPermissionCodes()
            ).toEqual([
                'tenant.bookings.read'
            ]);

            expect(component.selectionValid()).toBe(true);
        });

        it('should remove a selected permission', () => {

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            component.togglePermission(
                'tenant.bookings.read',
                false
            );

            expect(
                component.selectedPermissionCodes()
            ).toEqual([]);
        });

        it('should not duplicate selected permissions', () => {

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            expect(
                component.selectedPermissionCodes()
            ).toHaveLength(1);
        });

        it('should reject permissions outside the catalog', () => {

            component.togglePermission(
                'tenant.unknown.manage',
                true
            );

            expect(
                component.selectedPermissionCodes()
            ).toEqual([]);
        });

        it('should reject platform permissions', () => {

            component.togglePermission(
                'platform.users.manage',
                true
            );

            expect(
                component.selectedPermissionCodes()
            ).toEqual([]);
        });

        it('should clear all selected permissions', () => {

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            component.togglePermission(
                'tenant.services.read',
                true
            );

            component.clearPermissionSelection();

            expect(
                component.selectedPermissionCodes()
            ).toEqual([]);
        });

        it('should prevent creation without selected permissions', () => {

            component.prepareCreate();

            expect(component.confirmation()).toBeNull();

            expect(create).not.toHaveBeenCalled();
        });

        it('should preserve an immutable confirmation selection', () => {

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            component.prepareCreate();

            const request = getCreateRequest();

            component.togglePermission(
                'tenant.services.read',
                true
            );

            expect(request.permissionCodes).toEqual([
                'tenant.bookings.read'
            ]);

            expect(
                Object.isFrozen(request.permissionCodes)
            ).toBe(true);
        });
    });

    describe('Selection limits', () => {

        it('should allow up to fifty distinct permissions', () => {

            const largeCatalog =
                Array.from(
                    { length: 51 },
                    (_, index) => ({

                        code: `tenant.permission${index}.read`,

                        description: `Permission ${index}`
                    })
                );

            findAllowedPermissions.mockReturnValueOnce(
                of(largeCatalog)
            );

            initialize();

            fillForm();

            for (const permission of largeCatalog) {

                component.togglePermission(
                    permission.code,
                    true
                );
            }

            expect(
                component.selectedPermissionCodes()
            ).toHaveLength(50);

            expect(
                component.selectionValid()
            ).toBe(true);
        });

        it('should allow deselection after reaching the limit', () => {

            const largeCatalog =
                Array.from(
                    { length: 51 },
                    (_, index) => ({

                        code: `tenant.permission${index}.read`,

                        description: `Permission ${index}`
                    })
                );

            findAllowedPermissions.mockReturnValueOnce(
                of(largeCatalog)
            );

            initialize();

            fillForm();

            largeCatalog.slice(0, 50).forEach(
                permission => component.togglePermission(
                    permission.code,
                    true
                )
            );

            component.togglePermission(
                largeCatalog[0].code,
                false
            );

            component.togglePermission(
                largeCatalog[50].code,
                true
            );

            expect(
                component.selectedPermissionCodes()
            ).toHaveLength(50);

            expect(
                component.isPermissionSelected(
                    largeCatalog[50].code
                )
            ).toBe(true);
        });
    });

    describe('Creation validation and confirmation', () => {

        it('should include permission codes in the creation request', () => {

            initialize();

            prepareValidCreate();

            expect(getCreateRequest()).toMatchObject({

                userId: beneficiaryId,

                tenantId,

                reason: 'Atendimento técnico autorizado',

                permissionCodes: [
                    'tenant.bookings.read'
                ]
            });
        });

        it('should reject self-granting', () => {

            initialize();

            fillForm({
                userId: ownerId
            });

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            component.prepareCreate();

            expect(component.confirmation()).toBeNull();

            expect(component.error()).not.toBeNull();
        });

        it('should reject an invalid beneficiary UUID', () => {

            initialize();

            fillForm({
                userId: 'invalid-user'
            });

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            component.prepareCreate();

            expect(component.confirmation()).toBeNull();
        });

        it('should reject an invalid tenant UUID', () => {

            initialize();

            fillForm({
                tenantId: 'invalid-tenant'
            });

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            component.prepareCreate();

            expect(component.confirmation()).toBeNull();
        });

        it.each([
            0,
            -1,
            1.5,
            25
        ])(
            'should reject invalid duration %s',
            durationHours => {

                initialize();

                fillForm({ durationHours });

                component.togglePermission(
                    'tenant.bookings.read',
                    true
                );

                component.prepareCreate();

                expect(component.confirmation()).toBeNull();
            }
        );

        it('should reject blank justification', () => {

            initialize();

            fillForm({
                reason: '   '
            });

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            component.prepareCreate();

            expect(component.confirmation()).toBeNull();
        });

        it('should reject justification exceeding five hundred characters', () => {

            initialize();

            fillForm({
                reason: 'a'.repeat(501)
            });

            component.togglePermission(
                'tenant.bookings.read',
                true
            );

            component.prepareCreate();

            expect(component.confirmation()).toBeNull();
        });

        it('should not send a request before explicit confirmation', () => {

            initialize();

            prepareValidCreate();

            expect(create).not.toHaveBeenCalled();

            expect(component.confirmation()).not.toBeNull();
        });

        it('should cancel confirmation without sending a mutation', () => {

            initialize();

            prepareValidCreate();

            component.cancelConfirmation();

            expect(component.confirmation()).toBeNull();

            expect(create).not.toHaveBeenCalled();
        });

        it('should revalidate permissions before confirmation', () => {

            initialize();

            prepareValidCreate();

            component.catalog.set([
                catalog[1]
            ]);

            component.confirmOperation();

            expect(create).not.toHaveBeenCalled();

            expect(component.confirmation()).toBeNull();
        });

        it('should send the exact confirmed permission selection', () => {

            initialize();

            prepareValidCreate();

            const request = getCreateRequest();

            findById.mockReturnValueOnce(
                of(grantFromRequest(request))
            );

            component.confirmOperation();

            expect(create).toHaveBeenCalledExactlyOnceWith(
                context,
                request
            );

            expect(findById).toHaveBeenCalledExactlyOnceWith(
                context,
                grantId
            );

            expect(component.uncertain()).toBe(false);

            expect(component.success()).not.toBeNull();
        });

        it('should prevent duplicate submissions while executing', () => {

            const pending = new Subject<SupportGrant>();

            create.mockReturnValueOnce(
                pending.asObservable()
            );

            initialize();

            prepareValidCreate();

            component.confirmOperation();

            component.confirmOperation();

            expect(create).toHaveBeenCalledTimes(1);

            expect(component.executing()).toBe(true);
        });
    });

    describe('Creation reconciliation', () => {

        it('should reconcile a successful creation by returned identifier', () => {

            initialize();

            prepareValidCreate();

            const request = getCreateRequest();

            findById.mockReturnValueOnce(
                of(grantFromRequest(request))
            );

            component.confirmOperation();

            expect(findById).toHaveBeenCalledWith(
                context,
                grantId
            );

            expect(component.uncertain()).toBe(false);

            expect(
                component.reconciledGrant()?.id
            ).toBe(grantId);
        });

        it('should reject a creation response attributed to another owner', () => {

            initialize();

            prepareValidCreate();

            const request = getCreateRequest();

            create.mockReturnValueOnce(

                of(grantFromRequest(request, {
                    grantedBy: otherOwnerId
                }))
            );

            component.confirmOperation();

            expect(component.uncertain()).toBe(true);

            expect(component.success()).toBeNull();

            expect(findById).not.toHaveBeenCalled();
        });

        it('should not resend creation after a network failure', () => {

            create.mockReturnValueOnce(

                throwError(() => new HttpErrorResponse({
                    status: 0
                }))
            );

            initialize();

            prepareValidCreate();

            component.confirmOperation();

            expect(component.uncertain()).toBe(true);

            component.reload();

            expect(create).toHaveBeenCalledTimes(1);

            expect(component.canCreate()).toBe(false);
        });

        it('should not treat an empty reconciliation result as rollback', () => {

            create.mockReturnValueOnce(

                throwError(() => new HttpErrorResponse({
                    status: 503
                }))
            );

            initialize();

            prepareValidCreate();

            component.confirmOperation();

            expect(component.uncertain()).toBe(true);

            expect(component.success()).toBeNull();

            expect(component.reconciledGrant()).toBeNull();
        });

        it('should not prove operation identity using matching attributes alone', () => {

            initialize();

            prepareValidCreate();

            const request = getCreateRequest();

            create.mockReturnValueOnce(

                throwError(() => new HttpErrorResponse({
                    status: 0
                }))
            );

            findAll.mockReturnValueOnce(

                of({

                    ...createPage([
                        grantFromRequest(request)
                    ]),

                    size: 100
                })
            );

            component.confirmOperation();

            expect(component.reconciledGrant()).not.toBeNull();

            expect(component.uncertain()).toBe(true);

            expect(component.success()).toBeNull();
        });

        it('should reject ambiguous reconciliation across multiple pages', () => {

            initialize();

            prepareValidCreate();

            create.mockReturnValueOnce(

                throwError(() => new HttpErrorResponse({
                    status: 500
                }))
            );

            findAll.mockReturnValueOnce(

                of({

                    content: [],

                    page: 0,

                    size: 100,

                    totalElements: 101,

                    totalPages: 2
                })
            );

            component.confirmOperation();

            expect(component.uncertain()).toBe(true);

            expect(component.success()).toBeNull();
        });

        it('should not automatically retry after HTTP 401', () => {

            create.mockReturnValueOnce(

                throwError(() => new HttpErrorResponse({
                    status: 401
                }))
            );

            initialize();

            prepareValidCreate();

            component.confirmOperation();

            expect(create).toHaveBeenCalledTimes(1);

            expect(component.executing()).toBe(false);

            expect(component.error()).not.toBeNull();
        });

        it('should discard creation responses after a session change', () => {

            const pending = new Subject<SupportGrant>();

            create.mockReturnValueOnce(
                pending.asObservable()
            );

            initialize();

            prepareValidCreate();

            const request = getCreateRequest();

            component.confirmOperation();

            sessionState.set({

                userId: otherOwnerId,

                generation: 2
            });

            TestBed.tick();

            fixture.detectChanges();

            pending.next(grantFromRequest(request));

            expect(findById).not.toHaveBeenCalled();

            expect(component.success()).toBeNull();

            expect(component.reconciledGrant()).toBeNull();
        });
    });

    describe('Revocation', () => {

        it('should allow revocation of an active grant', () => {

            const grant = createGrant();

            findAll.mockReturnValueOnce(
                of(createPage([grant]))
            );

            initialize();

            expect(component.canRevoke(grant)).toBe(true);
        });

        it('should reject revocation of an expired grant', () => {

            const grant = createGrant({

                status: 'EXPIRED',

                expiresAt: new Date(
                    Date.now() - 1_000
                ).toISOString()
            });

            findAll.mockReturnValueOnce(
                of(createPage([grant]))
            );

            initialize();

            expect(component.canRevoke(grant)).toBe(false);
        });

        it('should reject revocation of an already revoked grant', () => {

            const grant = createGrant({

                status: 'REVOKED',

                revokedAt: new Date().toISOString()
            });

            findAll.mockReturnValueOnce(
                of(createPage([grant]))
            );

            initialize();

            expect(component.canRevoke(grant)).toBe(false);
        });

        it('should require confirmation before revocation', () => {

            const grant = createGrant();

            findAll.mockReturnValueOnce(
                of(createPage([grant]))
            );

            initialize();

            component.prepareRevoke(grant);

            expect(
                component.confirmation()?.operation.type
            ).toBe('REVOKE');

            expect(revoke).not.toHaveBeenCalled();
        });

        it('should reconcile revocation by grant identifier', () => {

            const grant = createGrant();

            findAll.mockReturnValueOnce(
                of(createPage([grant]))
            );

            findById.mockReturnValueOnce(

                of(createGrant({

                    status: 'REVOKED',

                    revokedAt: new Date().toISOString()
                }))
            );

            initialize();

            component.prepareRevoke(grant);

            component.confirmOperation();

            expect(revoke).toHaveBeenCalledExactlyOnceWith(
                context,
                grantId
            );

            expect(findById).toHaveBeenCalledExactlyOnceWith(
                context,
                grantId
            );

            expect(component.uncertain()).toBe(false);

            expect(component.success()).not.toBeNull();
        });

        it('should preserve uncertainty when revocation is not confirmed', () => {

            const grant = createGrant();

            findAll.mockReturnValueOnce(
                of(createPage([grant]))
            );

            initialize();

            component.prepareRevoke(grant);

            component.confirmOperation();

            expect(component.uncertain()).toBe(true);

            expect(component.success()).toBeNull();

            expect(revoke).toHaveBeenCalledTimes(1);
        });

        it('should reconcile an uncertain revocation without resending it', () => {

            const grant = createGrant();

            findAll.mockReturnValueOnce(
                of(createPage([grant]))
            );

            revoke.mockReturnValueOnce(

                throwError(() => new HttpErrorResponse({
                    status: 0
                }))
            );

            findById.mockReturnValueOnce(

                of(createGrant({

                    status: 'REVOKED',

                    revokedAt: new Date().toISOString()
                }))
            );

            initialize();

            component.prepareRevoke(grant);

            component.confirmOperation();

            expect(revoke).toHaveBeenCalledTimes(1);

            expect(component.uncertain()).toBe(false);

            expect(component.success()).not.toBeNull();
        });
    });

    describe('Filters and pagination', () => {

        it('should apply beneficiary and tenant filters', () => {

            initialize();

            component.filters.setValue({

                userId: beneficiaryId,

                tenantId,

                status: 'ACTIVE'
            });

            component.applyFilters();

            expect(findAll).toHaveBeenLastCalledWith(
                context,
                {

                    page: 0,

                    size: 20,

                    userId: beneficiaryId,

                    tenantId,

                    status: 'ACTIVE'
                }
            );
        });

        it('should reject invalid filter identifiers', () => {

            initialize();

            component.filters.controls.userId.setValue(
                'invalid'
            );

            component.applyFilters();

            expect(findAll).toHaveBeenCalledTimes(1);

            expect(component.error()).not.toBeNull();
        });

        it('should clear applied filters', () => {

            initialize();

            component.filters.controls.status.setValue(
                'REVOKED'
            );

            component.applyFilters();

            component.clearFilters();

            expect(findAll).toHaveBeenLastCalledWith(
                context,
                {

                    page: 0,

                    size: 20
                }
            );
        });

        it('should accept supported page sizes', () => {

            initialize();

            component.changePageSize('50');

            expect(component.size()).toBe(50);

            expect(findAll).toHaveBeenLastCalledWith(
                context,
                {

                    page: 0,

                    size: 50
                }
            );
        });

        it('should reject unsupported page sizes', () => {

            initialize();

            component.changePageSize('1000');

            expect(component.size()).toBe(20);

            expect(findAll).toHaveBeenCalledTimes(1);
        });
    });

    describe('Template rendering', () => {

        it('should render catalog descriptions and codes', () => {

            initialize();

            component.openCreate();

            fixture.detectChanges();

            const element: HTMLElement =
                fixture.nativeElement;

            expect(element.textContent).toContain(
                'Consultar agendamentos'
            );

            expect(element.textContent).toContain(
                'tenant.bookings.read'
            );
        });

        it('should render permission checkboxes without default selection', () => {

            initialize();

            component.openCreate();

            fixture.detectChanges();

            const element: HTMLElement =
                fixture.nativeElement;

            const checkboxes =
                element.querySelectorAll<HTMLInputElement>(
                    '.support-permission-option input[type="checkbox"]'
                );

            expect(checkboxes.length).toBe(catalog.length);

            expect(
                Array.from(checkboxes).every(
                    checkbox => !checkbox.checked
                )
            ).toBe(true);
        });

        it('should display selected permissions in confirmation', () => {

            initialize();

            prepareValidCreate();

            fixture.detectChanges();

            const element: HTMLElement =
                fixture.nativeElement;

            const confirmation = element.querySelector(
                '.support-confirmation'
            );

            expect(confirmation?.textContent).toContain(
                'tenant.bookings.read'
            );

            expect(confirmation?.textContent).toContain(
                'Consultar agendamentos'
            );
        });

        it('shows support grant records and names instead of UUID labels', () => {
            findAll.mockReturnValueOnce(of(createPage([createGrant({
                recordNumber: '8',
                userIdentity: { recordNumber: '3', name: 'Ana Oliveira' },
                tenantIdentity: { recordNumber: '5', name: 'Spa Homologação' },
                grantedByIdentity: { recordNumber: '1', name: 'Administrador Global' }
            })])));
            initialize();
            const content = fixture.nativeElement.textContent;
            expect(content).toContain('000008');
            expect(content).toContain('000003 — Ana Oliveira');
            expect(content).toContain('000005 — Spa Homologação');
            expect(content).not.toContain(grantId);
            expect(content).not.toContain(beneficiaryId);
            expect(content).not.toContain(tenantId);
        });

        it('should render historical permission codes', () => {

            findAll.mockReturnValueOnce(

                of(createPage([
                    createGrant()
                ]))
            );

            initialize();

            const element: HTMLElement =
                fixture.nativeElement;

            const history = element.querySelector(
                '.support-permission-history'
            );

            expect(history?.textContent).toContain(
                'tenant.bookings.read'
            );
        });

        it('should render legacy grants without permission codes', () => {

            findAll.mockReturnValueOnce(

                of(createPage([

                    createGrant({

                        status: 'REVOKED',

                        revokedAt: new Date().toISOString(),

                        permissionCodes: []
                    })
                ]))
            );

            initialize();

            const element: HTMLElement =
                fixture.nativeElement;

            expect(element.textContent).toContain(
                'Sem permissões registradas'
            );
        });
    });
});
