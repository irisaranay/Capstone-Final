import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MonthHistoryPage } from './month-history.page';

describe('MonthHistoryPage', () => {
  let component: MonthHistoryPage;
  let fixture: ComponentFixture<MonthHistoryPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(MonthHistoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
