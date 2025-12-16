import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaptainResidentsPage } from './captain-residents.page';

describe('CaptainResidentsPage', () => {
  let component: CaptainResidentsPage;
  let fixture: ComponentFixture<CaptainResidentsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(CaptainResidentsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
