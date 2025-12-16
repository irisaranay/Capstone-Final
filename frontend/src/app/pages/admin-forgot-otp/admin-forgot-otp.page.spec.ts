import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminForgotOtpPage } from './admin-forgot-otp.page';

describe('AdminForgotOtpPage', () => {
  let component: AdminForgotOtpPage;
  let fixture: ComponentFixture<AdminForgotOtpPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AdminForgotOtpPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
