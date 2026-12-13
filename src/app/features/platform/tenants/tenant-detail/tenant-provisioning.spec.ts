import { CommonModule } from '@angular/common';

import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    ActivatedRoute,
    ParamMap,
    RouterModule,
    convertToParamMap,
    provideRouter
} from '@angular/router';

import {
    BehaviorSubject,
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
    TenantDetail
} from './tenant-detail';

import {
    PlatformTenant
} from '../../models/platform-tenant';

import {
    PlatformTenantService
} from '../../services/platform-tenant';

describe('TenantProvisioning', () => {

    let fixture: ComponentFixture<TenantDetail>;

    let component: TenantDetail;

    let params: BehaviorSubject<ParamMap>;

    const findById = vi.fn();

    const provisionAccess = vi.fn();

    const createTenant = vi.fn();

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const otherId =
        '22222222-2222-4222-8222-222222222222';

    const tenant: PlatformTenant = {

        id: tenantId,

        name: 'Spa da Lu',

        slug: 'spa-da-lu',

        status: 'ACTIVE',

        timezone: 'America/Sao_Paulo',

        createdAt: '2026-12-01T12:00:00Z',

        updatedAt: '2026-12-02T15:00:00Z'
    };

    const otherTenant: PlatformTenant = {

        ...tenant,

        id: otherId,

        name: 'Spa Homologação',

        slug: 'spa-homologacao'
    };

    beforeEach(async () => {

        findById.mockReset();

        provisionAccess.mockReset();

        createTenant.mockReset();

        findById.mockReturnValue(of(tenant));

        provisionAccess.mockReturnValue(
            of(undefined)
        );

        createTenant.mockReturnValue(of(tenant));

        params = new BehaviorSubject(

            convertToParamMap({ tenantId })
        );

        await TestBed.configureTestingModule({

            declarations: [
                TenantDetail
            ],

            imports: [
                CommonModule,
                RouterModule
            ],

            providers: [

                provideRouter([]),

                {
                    provide: ActivatedRoute,

                    useValue: {

                        paramMap: params.asObservable()
                    }
                },

                {
                    provide: PlatformTenantService,

                    useValue: {

                        findById,

                        provisionAccess,

                        create: createTenant
                    }
                }
            ],

            errorOnUnknownElements: true,

            errorOnUnknownProperties: true

        }).compileComponents();
    });

    function create(): void {

        fixture =
            TestBed.createComponent(TenantDetail);

        component =
            fixture.componentInstance;

        fixture.detectChanges();
    }

    function confirmProvisioning(): void {

        component.requestProvisioning();

        component.provisionAccess();
    }

    function changeTenant(): void {

        findById.mockReturnValue(of(otherTenant));

        params.next(

            convertToParamMap({

                tenantId: otherId
            })
        );
    }

    // 01

    it('should initialize without provisioning state', () => {

        create();

        expect(component.provisioning()).toBe(false);

        expect(
            component.provisioningConfirmation()
        ).toBe(false);

        expect(
            component.provisioningSuccess()
        ).toBe(false);

        expect(
            component.provisioningError()
        ).toBeNull();
    });

    // 02

    it('should render the provisioning action', () => {

        create();

        const card =
            fixture.nativeElement.querySelector(
                '.provisioning-card'
            );

        expect(card).not.toBeNull();

        expect(card.textContent).toContain(
            'Provisionar acesso'
        );
    });

    // 03

    it('should require explicit confirmation', () => {

        create();

        component.provisionAccess();

        expect(
            provisionAccess
        ).not.toHaveBeenCalled();
    });

    // 04

    it('should open confirmation for the current tenant', () => {

        create();

        component.requestProvisioning();

        fixture.detectChanges();

        expect(
            component.provisioningConfirmation()
        ).toBe(true);

        const panel =
            fixture.nativeElement.querySelector(
                '.confirmation-panel'
            );

        expect(panel).not.toBeNull();

        expect(panel.textContent).toContain(
            tenant.name
        );

        expect(
            provisionAccess
        ).not.toHaveBeenCalled();
    });

    // 05

    it('should cancel confirmation without sending a request', () => {

        create();

        component.requestProvisioning();

        component.cancelProvisioningConfirmation();

        expect(
            component.provisioningConfirmation()
        ).toBe(false);

        expect(
            provisionAccess
        ).not.toHaveBeenCalled();
    });

    // 06

    it('should provision only the current tenant identifier', () => {

        create();

        confirmProvisioning();

        expect(
            provisionAccess
        ).toHaveBeenCalledExactlyOnceWith(
            tenantId
        );
    });

    // 07

    it('should not recreate the tenant during provisioning', () => {

        create();

        confirmProvisioning();

        expect(
            createTenant
        ).not.toHaveBeenCalled();
    });

    // 08

    it('should display successful provisioning', () => {

        create();

        confirmProvisioning();

        fixture.detectChanges();

        expect(
            component.provisioningSuccess()
        ).toBe(true);

        expect(component.provisioning()).toBe(false);

        const success =
            fixture.nativeElement.querySelector(
                '.provisioning-success'
            );

        expect(success).not.toBeNull();

        expect(success.textContent).toContain(
            'Provisionamento concluído com sucesso'
        );
    });

    // 09

    it('should prevent duplicate provisioning while pending', () => {

        const pending = new Subject<void>();

        provisionAccess.mockReturnValue(pending);

        create();

        confirmProvisioning();

        component.requestProvisioning();

        component.provisionAccess();

        expect(
            provisionAccess
        ).toHaveBeenCalledTimes(1);

        expect(component.provisioning()).toBe(true);

        pending.next(undefined);

        pending.complete();

        expect(component.provisioning()).toBe(false);
    });

    // 10

    it('should prevent repeated provisioning after success', () => {

        create();

        confirmProvisioning();

        confirmProvisioning();

        expect(
            provisionAccess
        ).toHaveBeenCalledTimes(1);
    });

    // 11

    it('should block provisioning while tenant is loading', () => {

        findById.mockReturnValue(

            new Subject<PlatformTenant>()
        );

        create();

        confirmProvisioning();

        expect(component.loading()).toBe(true);

        expect(
            provisionAccess
        ).not.toHaveBeenCalled();
    });

    // 12

    it('should block provisioning for an invalid route identifier', () => {

        params.next(

            convertToParamMap({

                tenantId: '../invalid-tenant'
            })
        );

        create();

        confirmProvisioning();

        expect(component.tenant()).toBeNull();

        expect(
            provisionAccess
        ).not.toHaveBeenCalled();
    });

    // 13

    it('should block provisioning after a failed tenant lookup', () => {

        findById.mockReturnValue(

            throwError(() => new HttpErrorResponse({

                status: 404
            }))
        );

        create();

        confirmProvisioning();

        expect(component.error()).not.toBeNull();

        expect(
            provisionAccess
        ).not.toHaveBeenCalled();
    });

    // 14

    it('should block provisioning for a mismatched tenant response', () => {

        findById.mockReturnValue(of(otherTenant));

        create();

        confirmProvisioning();

        expect(component.tenant()).toBeNull();

        expect(
            provisionAccess
        ).not.toHaveBeenCalled();
    });

    // 15

    it('should prevent reload during pending provisioning', () => {

        provisionAccess.mockReturnValue(

            new Subject<void>()
        );

        create();

        confirmProvisioning();

        component.reload();

        expect(findById).toHaveBeenCalledTimes(1);
    });

    // 16-20

    it.each([401, 403, 409, 503, 0])(

        'should safely handle provisioning HTTP error %s',

        status => {

            provisionAccess.mockReturnValue(

                throwError(() => new HttpErrorResponse({

                    status,

                    error: {

                        message: 'Sensitive internal details'
                    }
                }))
            );

            create();

            confirmProvisioning();

            fixture.detectChanges();

            expect(
                component.provisioningError()
            ).not.toBeNull();

            expect(
                component.provisioningSuccess()
            ).toBe(false);

            expect(component.provisioning()).toBe(false);

            expect(component.tenant()).toEqual(tenant);

            expect(
                createTenant
            ).not.toHaveBeenCalled();

            const alert =
                fixture.nativeElement.querySelector(
                    '.provisioning-error'
                );

            expect(alert).not.toBeNull();

            expect(alert.textContent).not.toContain(
                'Sensitive internal details'
            );

            expect(alert.textContent).toContain(
                'Não é necessário cadastrar'
            );
        }
    );

    // 21

    it('should require a new confirmation after failure', () => {

        provisionAccess.mockReturnValueOnce(

            throwError(() => new HttpErrorResponse({

                status: 503
            }))
        );

        create();

        confirmProvisioning();

        expect(
            component.provisioningError()
        ).not.toBeNull();

        component.provisionAccess();

        expect(
            provisionAccess
        ).toHaveBeenCalledTimes(1);

        confirmProvisioning();

        expect(
            provisionAccess
        ).toHaveBeenCalledTimes(2);

        expect(
            component.provisioningSuccess()
        ).toBe(true);

        expect(
            component.provisioningError()
        ).toBeNull();

        expect(
            createTenant
        ).not.toHaveBeenCalled();
    });

    // 22

    it('should cancel confirmation when the route changes', () => {

        create();

        component.requestProvisioning();

        changeTenant();

        expect(component.tenant()).toEqual(otherTenant);

        expect(
            component.provisioningConfirmation()
        ).toBe(false);

        component.provisionAccess();

        expect(
            provisionAccess
        ).not.toHaveBeenCalled();
    });

    // 23

    it('should ignore stale provisioning results after tenant change', () => {

        const pending = new Subject<void>();

        provisionAccess.mockReturnValueOnce(pending);

        create();

        confirmProvisioning();

        expect(pending.observed).toBe(true);

        changeTenant();

        expect(pending.observed).toBe(false);

        pending.next(undefined);

        pending.complete();

        expect(component.tenant()).toEqual(otherTenant);

        expect(
            component.provisioningSuccess()
        ).toBe(false);

        expect(
            component.provisioningError()
        ).toBeNull();

        expect(component.provisioning()).toBe(false);

        confirmProvisioning();

        expect(
            provisionAccess
        ).toHaveBeenLastCalledWith(otherId);

        expect(
            component.provisioningSuccess()
        ).toBe(true);
    });

    // 24

    it('should unsubscribe from pending provisioning on destruction', () => {

        const pending = new Subject<void>();

        provisionAccess.mockReturnValue(pending);

        create();

        confirmProvisioning();

        expect(pending.observed).toBe(true);

        fixture.destroy();

        expect(pending.observed).toBe(false);
    });
});
