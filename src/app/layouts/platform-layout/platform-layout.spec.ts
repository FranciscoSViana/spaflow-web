import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';

import { PlatformLayout } from './platform-layout';

describe('PlatformLayout', () => {

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        PlatformLayout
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
    const fixture = TestBed.createComponent(PlatformLayout);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the router outlet', () => {
    const fixture = TestBed.createComponent(PlatformLayout);

    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('router-outlet')
    ).not.toBeNull();
  });
});
