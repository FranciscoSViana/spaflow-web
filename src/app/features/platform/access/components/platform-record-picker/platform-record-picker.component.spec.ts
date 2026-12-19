import { CommonModule } from '@angular/common';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccessQueryService } from '../../../../access/services/access-query.service';
import { PlatformTenantService } from '../../../services/platform-tenant';
import { PlatformAccessSessionService, PlatformAccessSessionSnapshot } from '../../platform-access-session.service';
import { PlatformRecordPickerComponent } from './platform-record-picker.component';

describe('PlatformRecordPickerComponent', () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const tenantId = '22222222-2222-4222-8222-222222222222';
    const session = signal<PlatformAccessSessionSnapshot | null>(null);
    const findPlatformUsers = vi.fn();
    const list = vi.fn();
    let fixture: ComponentFixture<PlatformRecordPickerComponent>;
    let component: PlatformRecordPickerComponent;
    let control: FormControl<string>;

    beforeEach(async () => {
        session.set({ userId, generation: 1 });
        findPlatformUsers.mockReset().mockReturnValue(of({
            page: 0, size: 20, totalElements: 1, totalPages: 1,
            content: [{ id: userId, fullName: 'Ana Oliveira', recordNumber: '42' }]
        }));
        list.mockReset().mockReturnValue(of({
            page: 0, size: 20, totalElements: 1, totalPages: 1,
            content: [{ id: tenantId, name: 'Spa Homologação', recordNumber: '9' }]
        }));
        await TestBed.configureTestingModule({
            declarations: [PlatformRecordPickerComponent], imports: [CommonModule, ReactiveFormsModule],
            providers: [
                { provide: AccessQueryService, useValue: { findPlatformUsers } },
                { provide: PlatformTenantService, useValue: { list } },
                { provide: PlatformAccessSessionService, useValue: {
                    capture: () => session(),
                    isCurrent: (snapshot: PlatformAccessSessionSnapshot | null) =>
                        snapshot != null && snapshot.generation === session()?.generation
                            && snapshot.userId === session()?.userId
                } }
            ]
        }).compileComponents();
        fixture = TestBed.createComponent(PlatformRecordPickerComponent);
        component = fixture.componentInstance;
        control = new FormControl('', { nonNullable: true });
        fixture.componentRef.setInput('kind', 'user');
        fixture.componentRef.setInput('inputId', 'test-picker');
        fixture.componentRef.setInput('control', control);
        fixture.detectChanges();
    });

    it('loads only on demand and shows numbers and names instead of UUIDs', () => {
        expect(findPlatformUsers).not.toHaveBeenCalled();
        component.load();
        fixture.detectChanges();
        expect(findPlatformUsers).toHaveBeenCalledWith({ authenticationContext: 'PLATFORM' }, { page: 0, size: 20 });
        expect(fixture.nativeElement.textContent).toContain('000042 — Ana Oliveira');
        expect(fixture.nativeElement.textContent).not.toContain(userId);
        component.select(userId);
        expect(control.value).toBe(userId);
    });
    it('uses the authorized establishment directory', () => {
        fixture.componentRef.setInput('kind', 'tenant');
        fixture.detectChanges();
        component.load();
        fixture.detectChanges();
        expect(list).toHaveBeenCalledWith({ page: 0, size: 20 });
        expect(fixture.nativeElement.textContent).toContain('000009 — Spa Homologação');
        expect(fixture.nativeElement.textContent).not.toContain(tenantId);
    });
    it('does not accept a value absent from the authorized page', () => {
        component.load();
        control.setValue(tenantId);
        component.select(tenantId);
        expect(control.value).toBe('');
    });
    it('discards stale directory responses after a session change', () => {
        const pending = new Subject<unknown>();
        findPlatformUsers.mockReturnValue(pending);
        component.load();
        session.set({ userId: tenantId, generation: 2 });
        pending.next({ totalPages: 1, content: [{ id: userId, fullName: 'Ana', recordNumber: '1' }] });
        fixture.detectChanges();
        expect(component.choices()).toEqual([]);
        expect(component.loading()).toBe(false);
    });
    it('reports permission or transport failure without falling back to UUID input', () => {
        findPlatformUsers.mockReturnValue(throwError(() => new Error('forbidden')));
        component.load();
        fixture.detectChanges();
        expect(component.error()).toContain('Não foi possível');
        expect(component.choices()).toEqual([]);
        expect(fixture.nativeElement.querySelector('input')).toBeNull();
    });
});
