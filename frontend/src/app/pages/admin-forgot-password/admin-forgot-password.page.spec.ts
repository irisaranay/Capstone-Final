import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminForgotPasswordPage } from './admin-forgot-password.page';

describe('AdminForgotPasswordPage', () => {
  let component: AdminForgotPasswordPage;
  let fixture: ComponentFixture<AdminForgotPasswordPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AdminForgotPasswordPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
