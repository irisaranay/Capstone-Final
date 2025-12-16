import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RegHistoryPage } from './reg-history.page';

describe('RegHistoryPage', () => {
  let component: RegHistoryPage;
  let fixture: ComponentFixture<RegHistoryPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(RegHistoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
