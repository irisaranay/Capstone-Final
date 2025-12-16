import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResidentProfilePage } from './resident-profile.page';

describe('ResidentProfilePage', () => {
  let component: ResidentProfilePage;
  let fixture: ComponentFixture<ResidentProfilePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ResidentProfilePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
