import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BhwPage } from './bhw.page';

describe('BhwPage', () => {
  let component: BhwPage;
  let fixture: ComponentFixture<BhwPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(BhwPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
