import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaptainWalkinPage } from './captain-walkin.page';

describe('CaptainWalkinPage', () => {
  let component: CaptainWalkinPage;
  let fixture: ComponentFixture<CaptainWalkinPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(CaptainWalkinPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
