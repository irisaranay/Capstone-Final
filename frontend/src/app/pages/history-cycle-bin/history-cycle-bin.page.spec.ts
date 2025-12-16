import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HistoryCycleBinPage } from './history-cycle-bin.page';

describe('HistoryCycleBinPage', () => {
  let component: HistoryCycleBinPage;
  let fixture: ComponentFixture<HistoryCycleBinPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(HistoryCycleBinPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
