import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BhwPasswordPage } from './bhw-password.page';

describe('BhwPasswordPage', () => {
  let component: BhwPasswordPage;
  let fixture: ComponentFixture<BhwPasswordPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(BhwPasswordPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
