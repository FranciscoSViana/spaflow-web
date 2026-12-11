import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';

import { App } from './app';

describe('App', () => {

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        App
      ],
      imports: [
        RouterModule
      ],
      providers: [
        provideRouter([])
      ]
    }).compileComponents();
  });

  it('should create the application', () => {
    const fixture = TestBed.createComponent(App);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the root router outlet', () => {
    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('router-outlet')
    ).not.toBeNull();
  });
});
