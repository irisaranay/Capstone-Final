import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaptainRegistrationPage } from './captain-registration.page';

describe('CaptainRegistrationPage', () => {
  let component: CaptainRegistrationPage;
  let fixture: ComponentFixture<CaptainRegistrationPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(CaptainRegistrationPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
