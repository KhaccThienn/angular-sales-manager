import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
  });

  it('creates the application', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows dashboard metrics and demo products', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const content = fixture.nativeElement.textContent;
    expect(content).toContain('Tổng quan cửa hàng');
    expect(content).toContain('Tai nghe Bluetooth AirBeat');
    expect(content).toContain('Đơn đang xử lý');
  });
});
