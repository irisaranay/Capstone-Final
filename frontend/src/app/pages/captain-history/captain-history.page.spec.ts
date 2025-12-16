import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaptainHistoryPage } from './captain-history.page';

describe('CaptainHistoryPage', () => {
  let component: CaptainHistoryPage;
  let fixture: ComponentFixture<CaptainHistoryPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(CaptainHistoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
