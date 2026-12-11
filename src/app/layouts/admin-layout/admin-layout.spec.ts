import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';

import { AdminLayout } from './admin-layout';

describe('AdminLayout', () => {

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        AdminLayout
      ],
      imports: [
        RouterModule
      ],
      providers: [
        provideRouter([])
      ]
    }).compileComponents();
  });

  it('should create the layout', () => {
    const fixture = TestBed.createComponent(AdminLayout);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the router outlet', () => {
    const fixture = TestBed.createComponent(AdminLayout);

    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('router-outlet')
    ).not.toBeNull();
  });

  it('should start with the mobile menu closed', () => {
    const fixture = TestBed.createComponent(AdminLayout);

    expect(fixture.componentInstance.menuOpen()).toBe(false);
  });

  it('should toggle the mobile menu', () => {
    const fixture = TestBed.createComponent(AdminLayout);
    const component = fixture.componentInstance;

    component.toggleMenu();

    expect(component.menuOpen()).toBe(true);

    component.toggleMenu();

    expect(component.menuOpen()).toBe(false);
  });

  it('should close the mobile menu', () => {
    const fixture = TestBed.createComponent(AdminLayout);
    const component = fixture.componentInstance;

    component.toggleMenu();
    component.closeMenu();

    expect(component.menuOpen()).toBe(false);
  });
});
