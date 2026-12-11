import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SessionMenu } from './session-menu';

describe('SessionMenu', () => {
  let component: SessionMenu;
  let fixture: ComponentFixture<SessionMenu>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SessionMenu],
    }).compileComponents();

    fixture = TestBed.createComponent(SessionMenu);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
