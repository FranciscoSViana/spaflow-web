import { signal } from '@angular/core';

import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import {
  provideRouter
} from '@angular/router';

import { By } from '@angular/platform-browser';

import { of } from 'rxjs';

import {
  beforeEach,
  describe,
  expect,
  it
} from 'vitest';

import { AdminLayout } from './admin-layout';

import {
  LayoutsModule
} from '../layouts-module';

import {
  AuthService
} from '../../core/auth/services/auth';

import {
  AdminNavigationService
} from '../../core/auth/services/admin-navigation.service';

import {
  AdminNavigationGroup
} from '../../core/auth/models/admin-navigation-item.model';

import {
  ADMIN_NAVIGATION_GROUPS
} from '../../core/auth/constants/admin-navigation.constants';

import {
  SessionMenu
} from '../../shared/components/session-menu/session-menu';

describe('AdminLayout', () => {

  let fixture: ComponentFixture<AdminLayout>;

  let component: AdminLayout;

  const groups = signal<
    readonly AdminNavigationGroup[]
  >([]);

  const loading = signal(false);

  const ready = signal(true);

  const failed = signal(false);

  beforeEach(async () => {

    groups.set([]);

    loading.set(false);

    ready.set(true);

    failed.set(false);

    await TestBed.configureTestingModule({

      imports: [
        LayoutsModule
      ],

      providers: [

        provideRouter([]),

        {
          provide: AuthService,

          useValue: {

            user: () => null,

            busy: () => false,

            logout: () => of(undefined)
          }
        },

        {
          provide: AdminNavigationService,

          useValue: {

            groups,

            loading,

            ready,

            failed,

            hasNavigation:
              () => groups().length > 0
          }
        }
      ],

      errorOnUnknownElements: true,

      errorOnUnknownProperties: true

    }).compileComponents();

    fixture = TestBed.createComponent(AdminLayout);

    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  function navigationLinks():
    readonly HTMLAnchorElement[] {

    return Array.from(
      fixture.nativeElement.querySelectorAll(
        'nav .navigation-group a.navigation-link'
      ) as NodeListOf<HTMLAnchorElement>
    );
  }

  function navigationPaths():
    readonly string[] {

    return navigationLinks().map(
      link => link.getAttribute('href') ?? ''
    );
  }

  function navigationText(): string {

    const nav: HTMLElement =
      fixture.nativeElement.querySelector('nav');

    return nav.textContent ?? '';
  }

  function render(): void {

    fixture.detectChanges();
  }

  // Testes existentes preservados.

  it('should create the layout', () => {

    expect(component).toBeTruthy();
  });

  it('should render the router outlet', () => {

    expect(
      fixture.nativeElement.querySelector(
        'router-outlet'
      )
    ).not.toBeNull();
  });

  it('should start with the mobile menu closed', () => {

    expect(component.menuOpen()).toBe(false);
  });

  it('should toggle the mobile menu', () => {

    component.toggleMenu();

    expect(component.menuOpen()).toBe(true);

    component.toggleMenu();

    expect(component.menuOpen()).toBe(false);
  });

  it('should close the mobile menu', () => {

    component.toggleMenu();

    expect(component.menuOpen()).toBe(true);

    component.closeMenu();

    expect(component.menuOpen()).toBe(false);
  });

  it('should render exactly one session menu', () => {

    const menus = fixture.debugElement.queryAll(
      By.directive(SessionMenu)
    );

    expect(menus.length).toBe(1);
  });

  it('should bind the session menu to TENANT context', () => {

    const menu = fixture.debugElement.query(
      By.directive(SessionMenu)
    );

    expect(menu).not.toBeNull();

    const sessionMenu =
      menu.componentInstance as SessionMenu;

    expect(sessionMenu.context()).toBe('TENANT');
  });

  // Novos testes de autorização visual.

  it('should render no protected links without permissions', () => {

    expect(navigationLinks()).toHaveLength(0);
  });

  it('should display the empty navigation state', () => {

    expect(navigationText()).toContain(
      'Nenhuma funcionalidade disponível.'
    );
  });

  it('should render all authorized navigation groups', () => {

    groups.set(ADMIN_NAVIGATION_GROUPS);

    render();

    const elements =
      fixture.nativeElement.querySelectorAll(
        '.navigation-group'
      );

    expect(elements).toHaveLength(8);

    expect(navigationLinks()).toHaveLength(18);

    expect(navigationPaths()).toEqual([
      '/admin/dashboard',
      '/admin/reports/operational',
      '/admin/reports/financial',
      '/admin/reports/performance',
      '/admin/catalog/categories',
      '/admin/catalog/services',
      '/admin/customers',
      '/admin/professionals',
      '/admin/availability',
      '/admin/availability/weekly-hours',
      '/admin/availability/blocks',
      '/admin/availability/slots',
      '/admin/bookings',
      '/admin/financial',
      '/admin/notifications',
      '/admin/notifications/preferences',
      '/admin/notifications/templates',
      '/admin/website'
    ]);

    expect(navigationText()).toContain('Comunicação');
  });

  it('should render the bookings navigation link when authorized', () => {

    const agenda = ADMIN_NAVIGATION_GROUPS.find(
      group => group.id === 'availability'
    );

    if (!agenda) {
      throw new Error('Missing agenda navigation group.');
    }

    groups.set([{
      ...agenda,
      items: agenda.items.filter(item => item.id === 'bookings')
    }]);

    render();

    expect(navigationPaths()).toEqual(['/admin/bookings']);
    expect(navigationText()).toContain('Agendamentos');
  });

  it('should render only authorized catalog links', () => {

    groups.set(
      ADMIN_NAVIGATION_GROUPS.filter(
        group => group.id === 'catalog'
      )
    );

    render();

    expect(navigationPaths()).toEqual([

      '/admin/catalog/categories',

      '/admin/catalog/services'
    ]);
  });

  it('should not render dashboard without authorization', () => {

    groups.set(
      ADMIN_NAVIGATION_GROUPS.filter(
        group => group.id === 'team'
      )
    );

    render();

    expect(navigationPaths()).not.toContain(
      '/admin/dashboard'
    );

    expect(navigationPaths()).toContain(
      '/admin/professionals'
    );
  });

  it('should remove navigation when permissions are invalidated', () => {

    groups.set(ADMIN_NAVIGATION_GROUPS);

    render();

    expect(navigationLinks()).toHaveLength(18);

    groups.set([]);

    ready.set(false);

    render();

    expect(navigationLinks()).toHaveLength(0);
  });

  it('should render the loading state', () => {

    ready.set(false);

    loading.set(true);

    render();

    expect(navigationText()).toContain(
      'Carregando permissões...'
    );

    expect(navigationLinks()).toHaveLength(0);
  });

  it('should expose loading accessibility state', () => {

    loading.set(true);

    ready.set(false);

    render();

    const nav: HTMLElement =
      fixture.nativeElement.querySelector('nav');

    expect(
      nav.getAttribute('aria-busy')
    ).toBe('true');
  });

  it('should render permission loading errors', () => {

    ready.set(false);

    failed.set(true);

    render();

    expect(navigationText()).toContain(
      'Não foi possível consultar as permissões.'
    );

    expect(navigationLinks()).toHaveLength(0);
  });

  it('should provide a safe retry destination', () => {

    ready.set(false);

    failed.set(true);

    render();

    const retry: HTMLAnchorElement =
      fixture.nativeElement.querySelector(
        'nav a.navigation-link'
      );

    expect(retry).not.toBeNull();

    expect(
      retry.getAttribute('href')
    ).toBe('/admin');
  });

  it('should hide navigation during permission refresh', () => {

    groups.set(ADMIN_NAVIGATION_GROUPS);

    loading.set(true);

    ready.set(false);

    render();

    expect(navigationLinks()).toHaveLength(0);
  });

  it('should hide navigation after permission failure', () => {

    groups.set(ADMIN_NAVIGATION_GROUPS);

    ready.set(false);

    failed.set(true);

    render();

    expect(navigationLinks()).toHaveLength(0);
  });

  it('should point the brand to the administrative entry', () => {

    const brand: HTMLAnchorElement =
      fixture.nativeElement.querySelector('.brand');

    expect(
      brand.getAttribute('href')
    ).toBe('/admin');
  });

  it('should close the mobile menu when the brand is selected', () => {

    component.toggleMenu();

    render();

    const brand = fixture.debugElement.query(
      By.css('.brand')
    );

    brand.triggerEventHandler('click', new MouseEvent('click', { button: 0, ctrlKey: true }));

    expect(component.menuOpen()).toBe(false);
  });

  it('should close the mobile menu when a navigation item is selected', () => {

    groups.set(ADMIN_NAVIGATION_GROUPS);

    component.toggleMenu();

    render();

    const link = fixture.debugElement.query(
      By.css('.navigation-group a')
    );

    link.triggerEventHandler('click', new MouseEvent('click', { button: 0, ctrlKey: true }));

    expect(component.menuOpen()).toBe(false);
  });

  it('should preserve the session menu without navigation permissions', () => {

    groups.set([]);

    ready.set(false);

    render();

    expect(
      fixture.debugElement.queryAll(
        By.directive(SessionMenu)
      )
    ).toHaveLength(1);
  });
});
