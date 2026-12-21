import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';

import { PublicLayout } from './public-layout';

describe('PublicLayout', () => {

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        PublicLayout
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
    const fixture = TestBed.createComponent(PublicLayout);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the router outlet', () => {
    const fixture = TestBed.createComponent(PublicLayout);

    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('router-outlet')
    ).not.toBeNull();
  });

  it('offers public booking management without requiring login', () => {
    const fixture = TestBed.createComponent(PublicLayout);
    fixture.detectChanges();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a[href$="/agendamentos"]');
    expect(link?.textContent?.trim()).toBe('Consultar agendamento');
  });

  it('should expose the current year', () => {
    const fixture = TestBed.createComponent(PublicLayout);

    expect(
      fixture.componentInstance.currentYear
    ).toBe(new Date().getFullYear());
  });
});
