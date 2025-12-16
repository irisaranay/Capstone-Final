import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaptainTemplatePage } from './captain-template.page';

describe('CaptainTemplatePage', () => {
  let component: CaptainTemplatePage;
  let fixture: ComponentFixture<CaptainTemplatePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(CaptainTemplatePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
