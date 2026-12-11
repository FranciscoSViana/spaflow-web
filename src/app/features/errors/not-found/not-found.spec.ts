import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';

import { NotFound } from './not-found';

describe('NotFound', () => {

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        NotFound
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
    const fixture = TestBed.createComponent(NotFound);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should display the not found status', () => {
    const fixture = TestBed.createComponent(NotFound);

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent)
      .toContain('404');
  });
});
