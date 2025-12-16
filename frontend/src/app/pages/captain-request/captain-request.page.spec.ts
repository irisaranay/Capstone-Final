import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaptainRequestPage } from './captain-request.page';

describe('CaptainRequestPage', () => {
  let component: CaptainRequestPage;
  let fixture: ComponentFixture<CaptainRequestPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(CaptainRequestPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
