import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';

import { Forbidden } from './forbidden';

describe('Forbidden', () => {

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        Forbidden
      ],
      imports: [
        RouterModule
      ],
      providers: [
        provideRouter([])
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(Forbidden);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should display the forbidden status', () => {
    const fixture = TestBed.createComponent(Forbidden);

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent)
      .toContain('403');
  });
});
