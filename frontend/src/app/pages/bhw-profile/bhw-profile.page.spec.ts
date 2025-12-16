import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BhwProfilePage } from './bhw-profile.page';

describe('BhwProfilePage', () => {
  let component: BhwProfilePage;
  let fixture: ComponentFixture<BhwProfilePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(BhwProfilePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
