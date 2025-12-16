import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MasterlistPage } from './masterlist.page';

describe('MasterlistPage', () => {
  let component: MasterlistPage;
  let fixture: ComponentFixture<MasterlistPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(MasterlistPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
