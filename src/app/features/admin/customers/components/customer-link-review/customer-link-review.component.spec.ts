import { CommonModule } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, RouterModule, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../../core/auth/services/auth';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { Customer } from '../../models/customer.model';
import { CustomerLinkReview } from '../../models/customer-link-review.model';
import { CustomerService } from '../../services/customer.service';
import { CustomerLinkReviewService } from '../../services/customer-link-review.service';
import { CustomerLinkReviewComponent } from './customer-link-review.component';

describe('CustomerLinkReviewComponent', () => {
  const id = '11111111-1111-4111-8111-111111111111', reference = '22222222-2222-4222-8222-222222222222';
  const tenantId = '33333333-3333-4333-8333-333333333333', otherId = '44444444-4444-4444-8444-444444444444';
  const customer: Customer = { id, recordNumber: '23', fullName: 'Cliente Teste', phone: '11912345678', email: null, notes: null,
    createdAt: '2026-12-18T10:00:00Z', updatedAt: '2026-12-18T10:00:00Z' };
  const pending: CustomerLinkReview = { requestId: reference, tenantId, status: 'PENDING',
    createdAt: '2026-12-18T10:00:00Z', expiresAt: '2099-12-20T12:00:00Z', reviewedAt: null };
  const approved: CustomerLinkReview = { ...pending, status: 'APPROVED', reviewedAt: '2026-12-19T10:00:00Z' };
  const owner = signal(true), allowed = signal(true);
  const params = new BehaviorSubject(convertToParamMap({ id }));
  const find = vi.fn((_reference: string) => of(pending));
  const approve = vi.fn((_reference: string, _id: string) => of(approved));
  const reject = vi.fn((_reference: string) => of(undefined));
  const get = vi.fn((customerId: string) => of({ ...customer, id: customerId }));
  beforeEach(async () => {
    owner.set(true); allowed.set(true); params.next(convertToParamMap({ id }));
    find.mockReset().mockImplementation(() => of(pending));
    approve.mockReset().mockImplementation(() => of(approved));
    reject.mockReset().mockImplementation(() => of(undefined));
    get.mockReset().mockImplementation(customerId => of({ ...customer, id: customerId }));
    await TestBed.configureTestingModule({ declarations: [CustomerLinkReviewComponent], imports: [CommonModule, RouterModule],
      providers: [provideRouter([]), { provide: ActivatedRoute, useFactory: (router: Router) => ({ paramMap: params, snapshot: router.routerState.root.snapshot }), deps: [Router] }]
    }).overrideComponent(CustomerLinkReviewComponent, { set: { providers: [
      { provide: AuthService, useValue: { hasRole: () => owner() } },
      { provide: TenantActionAuthorizationService, useValue: { canRead: () => allowed() } },
      { provide: CustomerService, useValue: { get } },
      { provide: CustomerLinkReviewService, useValue: { find, approve, reject } }
    ] } }).compileComponents();
  });
  function start() {
    const fixture = TestBed.createComponent(CustomerLinkReviewComponent);
    fixture.detectChanges();
    return fixture;
  }
  function consult(component: CustomerLinkReviewComponent): void { component.changeReference(reference); component.consult(); }
  it('renders the business customer identity without exposing customer UUID', () => {
    const fixture = start(); const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('000023 — Cliente Teste'); expect(text).not.toContain(id);
  });
  it('does not load or mutate for a non-owner', () => {
    owner.set(false); const component = start().componentInstance; consult(component); component.submit();
    expect(get).not.toHaveBeenCalled(); expect(find).not.toHaveBeenCalled(); expect(approve).not.toHaveBeenCalled();
  });
  it('rejects an invalid reference before HTTP', () => {
    const component = start().componentInstance; component.changeReference('bad'); component.consult();
    expect(find).not.toHaveBeenCalled(); expect(component.error()).toContain('referência válida');
  });
  it('requires explicit approval and confirmation before invoking the endpoint', () => {
    const fixture = start(), component = fixture.componentInstance; consult(component); component.choose('approve');
    fixture.detectChanges(); expect((fixture.nativeElement as HTMLElement).textContent).toContain('canal confiável');
    component.submit(); expect(approve).not.toHaveBeenCalled();
    component.confirm(true); component.submit();
    expect(approve).toHaveBeenCalledWith(reference, id); expect(component.notice()).toContain('ainda precisa confirmar');
    component.submit(); expect(approve).toHaveBeenCalledTimes(1);
  });
  it('rejects only after explicit rejection confirmation', () => {
    const component = start().componentInstance; consult(component); component.choose('reject'); component.confirm(true); component.submit();
    expect(reject).toHaveBeenCalledWith(reference); expect(approve).not.toHaveBeenCalled();
    expect(component.notice()).toContain('recusada');
  });
  it('clears confirmation when the decision or reference changes', () => {
    const component = start().componentInstance; consult(component); component.choose('approve'); component.confirm(true);
    component.choose('reject'); expect(component.confirmed()).toBe(false);
    component.confirm(true); component.changeReference(otherId); expect(component.confirmed()).toBe(false);
    component.submit(); expect(reject).not.toHaveBeenCalled();
  });
  it('does not allow decision on terminal or expired requests', () => {
    const component = start().componentInstance;
    for (const item of [approved, { ...pending, expiresAt: '2020-01-01T00:00:00Z' }]) {
      find.mockReturnValueOnce(of(item)); consult(component); component.choose('approve'); component.confirm(true); component.submit();
    }
    expect(approve).not.toHaveBeenCalled();
  });
  it('never duplicates an in-flight mutation and requires read-only reconciliation after failure', () => {
    const component = start().componentInstance; consult(component);
    const response = new Subject<CustomerLinkReview>(); approve.mockReturnValueOnce(response);
    component.choose('approve'); component.confirm(true); component.submit(); component.submit();
    expect(approve).toHaveBeenCalledTimes(1);
    response.error(new Error('network')); expect(component.uncertain()).toBe(true);
    component.changeReference(otherId); expect(component.reference()).toBe(reference);
    component.choose('approve'); component.confirm(true); component.submit(); expect(approve).toHaveBeenCalledTimes(1);
    find.mockReturnValueOnce(of(approved)); component.consult(); expect(component.uncertain()).toBe(false);
    expect(component.canDecide()).toBe(false);
  });
  it('keeps reconciliation pending when the read fails', () => {
    const component = start().componentInstance; consult(component);
    reject.mockReturnValueOnce(throwError(() => new Error('network')));
    component.choose('reject'); component.confirm(true); component.submit();
    find.mockReturnValueOnce(throwError(() => new Error('network'))); component.consult();
    expect(component.uncertain()).toBe(true); expect(component.canDecide()).toBe(false);
  });
  it('clears previous decisions when customer route changes', () => {
    const component = start().componentInstance; consult(component); component.choose('approve'); component.confirm(true);
    params.next(convertToParamMap({ id: otherId })); component.submit();
    expect(component.customer()?.id).toBe(otherId); expect(component.review()).toBeNull(); expect(approve).not.toHaveBeenCalled();
  });
  it('clears customer and review on revoked permission', () => {
    const fixture = start(), component = fixture.componentInstance; consult(component); component.choose('approve'); component.confirm(true);
    allowed.set(false); fixture.detectChanges(); component.submit();
    expect(component.customer()).toBeNull(); expect(component.review()).toBeNull(); expect(approve).not.toHaveBeenCalled();
  });
});
