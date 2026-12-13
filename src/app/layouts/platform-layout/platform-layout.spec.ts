import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';

import { of } from 'rxjs';

import { PlatformLayout } from './platform-layout';
import { LayoutsModule } from '../layouts-module';

import {
  AuthService
} from '../../core/auth/services/auth';

import {
  SessionMenu
} from '../../shared/components/session-menu/session-menu';

describe('PlatformLayout', () => {

  let fixture: ComponentFixture<PlatformLayout>;
  let component: PlatformLayout;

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

    fixture = TestBed.createComponent(PlatformLayout);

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

  it('should render exactly one session menu', () => {

    const menus = fixture.debugElement.queryAll(
      By.directive(SessionMenu)
    );

    expect(menus.length).toBe(1);
  });

  it('should bind the session menu to PLATFORM context', () => {

    const menu = fixture.debugElement.query(
      By.directive(SessionMenu)
    );

    expect(menu).not.toBeNull();

    const sessionMenu =
      menu.componentInstance as SessionMenu;

    expect(sessionMenu.context()).toBe('PLATFORM');
  });
});
