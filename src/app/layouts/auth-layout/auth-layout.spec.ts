import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';

import { AuthLayout } from './auth-layout';

describe('AuthLayout', () => {

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        AuthLayout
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
    const fixture = TestBed.createComponent(AuthLayout);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the router outlet', () => {
    const fixture = TestBed.createComponent(AuthLayout);

    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('router-outlet')
    ).not.toBeNull();
  });
});
