import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    beforeEach,
    describe,
    expect,
    it
} from 'vitest';

import {
    BookingStatusHistory
} from '../../models/booking-status-history.model';

import {
    BookingStatusHistoryComponent
} from './booking-status-history.component';

describe('BookingStatusHistoryComponent', () => {

    const id =
        '11111111-1111-4111-8111-111111111111';

    const actorId =
        '22222222-2222-4222-8222-222222222222';

    const initial: BookingStatusHistory = {

        id,

        bookingId: id,

        tenantId: id,

        previousStatus: null,

        newStatus: 'PENDING_CONFIRMATION',

        actorType: 'PUBLIC_CUSTOMER',

        actorCustomerId: actorId,

        changedBy: null,

        changedAt: '2030-01-10T12:00:00Z',

        reason: null
    };

    const confirmed: BookingStatusHistory = {

        ...initial,

        id: actorId,

        previousStatus: 'PENDING_CONFIRMATION',

        newStatus: 'CONFIRMED',

        actorType: 'ADMIN_USER',

        changedBy: actorId,

        actorCustomerId: null,

        changedAt: '2030-01-10T12:05:00Z',

        reason: 'Confirmado pela recepção.'
    };

    let fixture:
        ComponentFixture<BookingStatusHistoryComponent>;

    beforeEach(async () => {

        await TestBed.configureTestingModule({

            declarations: [
                BookingStatusHistoryComponent
            ]

        }).compileComponents();

        fixture = TestBed.createComponent(
            BookingStatusHistoryComponent
        );

        fixture.componentRef.setInput(
            'timezone',
            'America/Sao_Paulo'
        );

        fixture.componentRef.setInput(
            'events',
            [confirmed, initial]
        );
    });

    it('renders the authorized actor record and name without the UUID', () => {
        fixture.componentRef.setInput('events', [{
            ...confirmed, actorIdentity: { recordNumber: '5', name: 'Ana Oliveira' }
        }]);
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('000005 — Ana Oliveira');
        expect(fixture.nativeElement.textContent).not.toContain(actorId);
    });

    it('renders the history in chronological order', () => {

        fixture.detectChanges();

        const items: NodeListOf<HTMLElement> =
            fixture.nativeElement.querySelectorAll(
                '.timeline-event'
            );

        expect(items.length).toBe(2);

        expect(items[0].textContent)
            .toContain('Registro inicial');

        expect(items[1].textContent)
            .toContain('Confirmado');
    });

    it('does not display the technical actor identifier', () => {

        fixture.detectChanges();

        expect(fixture.nativeElement.textContent)
            .not.toContain(actorId);
    });

    it('displays the recorded reason', () => {

        fixture.detectChanges();

        expect(fixture.nativeElement.textContent)
            .toContain('Confirmado pela recepção.');
    });

    it('displays the establishment local time', () => {

        fixture.detectChanges();

        expect(fixture.nativeElement.textContent)
            .toContain('09:00:00');
    });

    it('renders an empty history message', () => {

        fixture.componentRef.setInput(
            'events',
            []
        );

        fixture.detectChanges();

        expect(fixture.nativeElement.textContent)
            .toContain('Nenhuma alteração');
    });

    it('does not invent legacy author identification', () => {

        fixture.componentRef.setInput(
            'events',
            [{

                ...initial,

                actorCustomerId: null,

                actorType: 'LEGACY_UNSPECIFIED'
            }]
        );

        fixture.detectChanges();

        expect(fixture.nativeElement.textContent)
            .toContain('Autor não identificado');

        expect(fixture.nativeElement.textContent)
            .not.toContain(actorId);
    });
});
