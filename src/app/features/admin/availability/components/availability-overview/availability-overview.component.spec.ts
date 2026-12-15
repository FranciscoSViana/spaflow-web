import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    RouterModule,
    provideRouter
} from '@angular/router';

import {
    beforeEach,
    describe,
    expect,
    it
} from 'vitest';

import {
    AvailabilityOverviewComponent
} from './availability-overview.component';

describe('AvailabilityOverviewComponent', () => {

    let fixture:
        ComponentFixture<AvailabilityOverviewComponent>;

    let component: AvailabilityOverviewComponent;

    let element: HTMLElement;

    beforeEach(async () => {

        await TestBed.configureTestingModule({

            declarations: [
                AvailabilityOverviewComponent
            ],

            imports: [
                RouterModule
            ],

            providers: [
                provideRouter([])
            ]

        }).compileComponents();

        fixture = TestBed.createComponent(
            AvailabilityOverviewComponent
        );

        component = fixture.componentInstance;

        element = fixture.nativeElement as HTMLElement;

        fixture.detectChanges();
    });

    it('should create component', () => {

        expect(component).toBeTruthy();
    });

    it('should expose three navigation items', () => {

        expect(component.navigationItems)
            .toHaveLength(3);
    });

    it('should render page heading', () => {

        expect(
            element.querySelector('h1')?.textContent
        ).toContain('Disponibilidade');
    });

    it('should render three navigation cards', () => {

        expect(
            element.querySelectorAll('.availability-card')
        ).toHaveLength(3);
    });

    it('should render weekly hours route', () => {

        expect(
            element.querySelector(
                'a[href="/admin/availability/weekly-hours"]'
            )
        ).not.toBeNull();
    });

    it('should render time blocks route', () => {

        expect(
            element.querySelector(
                'a[href="/admin/availability/blocks"]'
            )
        ).not.toBeNull();
    });

    it('should render available slots route', () => {

        expect(
            element.querySelector(
                'a[href="/admin/availability/slots"]'
            )
        ).not.toBeNull();
    });

    it('should render dashboard navigation', () => {

        expect(
            element.querySelector(
                'a[href="/admin/dashboard"]'
            )
        ).not.toBeNull();
    });

    it('should expose immutable navigation items', () => {

        expect(
            Object.isFrozen(component.navigationItems)
        ).toBe(true);

        for (const item of component.navigationItems) {

            expect(Object.isFrozen(item)).toBe(true);
        }
    });

    it('should use unique navigation identifiers', () => {

        const identifiers: Set<string> = new Set(
            component.navigationItems.map(
                item => item.id
            )
        );

        expect(identifiers.size).toBe(3);
    });

    it('should associate section with its heading', () => {

        expect(
            element.querySelector('section')
                ?.getAttribute('aria-labelledby')
        ).toBe('availability-title');
    });

    it('should hide decorative icons from assistive technology', () => {

        const icons: NodeListOf<Element> =
            element.querySelectorAll('.availability-icon');

        expect(icons.length).toBe(3);

        for (const icon of icons) {

            expect(
                icon.getAttribute('aria-hidden')
            ).toBe('true');
        }
    });

    it('should explain booking conflict protection', () => {

        expect(
            element.querySelector(
                '.availability-information'
            )?.textContent
        ).toContain('agendamentos existentes');
    });
});
