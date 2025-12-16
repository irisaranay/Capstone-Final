import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminResetPasswordPage } from './admin-reset-password.page';

describe('AdminResetPasswordPage', () => {
  let component: AdminResetPasswordPage;
  let fixture: ComponentFixture<AdminResetPasswordPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AdminResetPasswordPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
