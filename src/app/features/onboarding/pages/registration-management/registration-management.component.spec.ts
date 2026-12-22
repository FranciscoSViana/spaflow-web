import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';

import { of, Subject, throwError } from 'rxjs';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    RegistrationManagementComponent
} from './registration-management.component';

import {
    TenantRegistrationService
} from '../../services/tenant-registration.service';

import {
    TenantRegistration,
    TenantRegistrationPage
} from '../../models/tenant-registration.model';

describe('RegistrationManagementComponent', () => {

    let component: RegistrationManagementComponent;

    const registration: TenantRegistration = {
        id: 'aa18ce6d-d4d6-4450-aa52-9313f2199420',
        establishmentName: 'Spa de Teste',
        requestedSlug: 'spa-de-teste',
        segment: 'SPA',
        ownerFullName: 'Test Owner',
        ownerEmail: 'owner@example.com',
        phone: '+55 11 99999-9999',
        commercialPhone: null,
        city: 'Sao Paulo',
        state: 'SP',
        description: null,
        websiteUrl: null,
        instagramUrl: null,
        timezone: 'America/Sao_Paulo',
        status: 'PENDING_REVIEW',
        createdAt: '2026-12-22T12:00:00Z',
        emailVerifiedAt: '2026-12-22T12:01:00Z',
        reviewedByUserId: null,
        reviewedAt: null,
        rejectionReason: null,
        approvedTenantId: null,
        invitationDeliveryStatus: null,
        invitationExpiresAt: null,
        ownerActivatedAt: null
    };

    const page: TenantRegistrationPage = {
        content: [registration],
        page: 0,
        size: 20,
        totalElements: 1
    };

    const service = {
        list: vi.fn<TenantRegistrationService['list']>(),
        findById: vi.fn<TenantRegistrationService['findById']>(),
        approve: vi.fn<TenantRegistrationService['approve']>(),
        reject: vi.fn<TenantRegistrationService['reject']>(),
        resendInvitation:
            vi.fn<TenantRegistrationService['resendInvitation']>()
    };

    beforeEach(() => {

        vi.resetAllMocks();

        service.list.mockReturnValue(of(page));
        service.findById.mockReturnValue(of(registration));
        service.approve.mockReturnValue(of(undefined));
        service.reject.mockReturnValue(of(undefined));
        service.resendInvitation.mockReturnValue(of(undefined));

        TestBed.configureTestingModule({
            providers: [
                {
                    provide: TenantRegistrationService,
                    useValue: service
                }
            ]
        });

        component = TestBed.runInInjectionContext(
            () => new RegistrationManagementComponent()
        );
    });

    afterEach(() => {
        TestBed.resetTestingModule();
    });

    it('should load pending review registrations on initialization', () => {

        component.ngOnInit();

        expect(service.list).toHaveBeenCalledWith(
            'PENDING_REVIEW',
            0,
            20
        );

        expect(component.result()).toEqual(page);
        expect(component.loading()).toBe(false);
    });

    it('should reject negative pages', () => {

        component.load(-1);

        expect(service.list).not.toHaveBeenCalled();
    });

    it('should prevent concurrent list requests', () => {

        const response = new Subject<TenantRegistrationPage>();

        service.list.mockReturnValue(response);

        component.load(0);
        component.load(1);

        expect(service.list).toHaveBeenCalledTimes(1);
        expect(component.loading()).toBe(true);

        response.next(page);
        response.complete();

        expect(component.loading()).toBe(false);
    });

    it('should handle status filters', () => {

        component.changeStatus('APPROVED');

        expect(component.status()).toBe('APPROVED');

        expect(service.list).toHaveBeenCalledWith(
            'APPROVED',
            0,
            20
        );
    });

    it('should ignore unknown status filters', () => {

        component.changeStatus('UNKNOWN');

        expect(component.status()).toBe('PENDING_REVIEW');
        expect(service.list).not.toHaveBeenCalled();
    });

    it('should open and close registration details', () => {

        component.openDetails(registration.id);

        expect(service.findById).toHaveBeenCalledWith(registration.id);
        expect(component.selected()).toEqual(registration);

        component.prepareAction('REJECT');
        component.rejectionReason.setValue('Reason');

        component.closeDetails();

        expect(component.selected()).toBeNull();
        expect(component.pendingAction()).toBeNull();
        expect(component.rejectionReason.value).toBe('');
    });

    it('should prepare approval only for verified pending requests', () => {

        expect(component.canExecute(registration, 'APPROVE')).toBe(true);

        expect(component.canExecute({
            ...registration,
            emailVerifiedAt: null
        }, 'APPROVE')).toBe(false);

        expect(component.canExecute({
            ...registration,
            status: 'APPROVED'
        }, 'APPROVE')).toBe(false);
    });

    it('should ignore actions without a selected request', () => {

        component.prepareAction('APPROVE');
        component.confirmAction();

        expect(component.pendingAction()).toBeNull();
        expect(service.approve).not.toHaveBeenCalled();
    });

    it('should approve a verified registration and reload the list', () => {

        component.openDetails(registration.id);
        component.prepareAction('APPROVE');
        component.confirmAction();

        expect(service.approve).toHaveBeenCalledWith(registration.id);

        expect(component.successMessage()).not.toBe('');
        expect(component.selected()).toBeNull();
        expect(component.actionLoading()).toBe(false);

        expect(service.list).toHaveBeenCalledWith(
            'PENDING_REVIEW',
            0,
            20
        );
    });

    it('should reject an empty or whitespace-only rejection reason', () => {

        component.openDetails(registration.id);
        component.prepareAction('REJECT');

        component.confirmAction();

        component.rejectionReason.setValue('   ');
        component.confirmAction();

        expect(service.reject).not.toHaveBeenCalled();
        expect(component.errorMessage()).not.toBe('');
    });

    it('should reject registration with a normalized reason', () => {

        component.openDetails(registration.id);
        component.prepareAction('REJECT');

        component.rejectionReason.setValue('  Invalid documentation  ');

        component.confirmAction();

        expect(service.reject).toHaveBeenCalledWith(
            registration.id,
            'Invalid documentation'
        );

        expect(component.successMessage()).not.toBe('');
    });

    it('should cancel a pending action', () => {

        component.openDetails(registration.id);
        component.prepareAction('REJECT');

        component.cancelAction();

        expect(component.pendingAction()).toBeNull();
        expect(component.rejectionReason.value).toBe('');
    });

    it('should allow invitation resend only for unactivated owners', () => {

        expect(component.canExecute(registration, 'RESEND')).toBe(false);

        const approved: TenantRegistration = {
            ...registration,
            status: 'APPROVED',
            ownerActivatedAt: null
        };

        expect(component.canExecute(approved, 'RESEND')).toBe(true);

        expect(component.canExecute({
            ...approved,
            ownerActivatedAt: '2026-12-22T12:00:00Z'
        }, 'RESEND')).toBe(false);
    });

    it('should resend an approved owner invitation', () => {

        service.findById.mockReturnValue(
            of({
                ...registration,
                status: 'APPROVED'
            })
        );

        component.openDetails(registration.id);
        component.prepareAction('RESEND');
        component.confirmAction();

        expect(service.resendInvitation)
            .toHaveBeenCalledWith(registration.id);

        expect(component.successMessage()).not.toBe('');
    });

    it('should calculate whether another page exists', () => {

        expect(component.hasNextPage()).toBe(false);

        component.result.set({
            ...page,
            totalElements: 21
        });

        expect(component.hasNextPage()).toBe(true);

        component.result.set({
            ...page,
            page: 1,
            totalElements: 21
        });

        expect(component.hasNextPage()).toBe(false);
    });

    it.each([401, 403, 409, 429, 500])(
        'should handle list HTTP status %s',
        status => {

            service.list.mockReturnValue(
                throwError(() => new HttpErrorResponse({ status }))
            );

            component.load(0);

            expect(component.errorMessage()).not.toBe('');
            expect(component.loading()).toBe(false);
            expect(component.result()).toBeNull();
        }
    );

    it('should handle failed detail requests', () => {

        service.findById.mockReturnValue(
            throwError(() => new HttpErrorResponse({ status: 404 }))
        );

        component.openDetails(registration.id);

        expect(component.selected()).toBeNull();
        expect(component.detailLoading()).toBe(false);
        expect(component.errorMessage()).not.toBe('');
    });

    it('should reset action state after an approval conflict', () => {

        service.approve.mockReturnValue(
            throwError(() => new HttpErrorResponse({ status: 409 }))
        );

        component.openDetails(registration.id);
        component.prepareAction('APPROVE');
        component.confirmAction();

        expect(component.pendingAction()).toBeNull();
        expect(component.actionLoading()).toBe(false);
        expect(component.successMessage()).toBe('');
        expect(component.errorMessage()).not.toBe('');
    });
});
