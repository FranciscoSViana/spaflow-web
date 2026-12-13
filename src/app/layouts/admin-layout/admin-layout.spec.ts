import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';

import { of } from 'rxjs';

import { AdminLayout } from './admin-layout';
import { LayoutsModule } from '../layouts-module';

import {
  AuthService
} from '../../core/auth/services/auth';

import {
  SessionMenu
} from '../../shared/components/session-menu/session-menu';

describe('AdminLayout', () => {

  let fixture: ComponentFixture<AdminLayout>;
  let component: AdminLayout;

  beforeEach(async () => {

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
        }
      ],

      errorOnUnknownElements: true,
      errorOnUnknownProperties: true

    }).compileComponents();

    fixture = TestBed.createComponent(AdminLayout);

    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  it('should create the layout', () => {

    expect(component).toBeTruthy();
  });

  it('should render the router outlet', () => {

    expect(
      fixture.nativeElement.querySelector('router-outlet')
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
});
