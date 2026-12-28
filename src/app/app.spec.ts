import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';
import { InventoryService } from './inventory.service';
import { StoreState } from './models';

const state: StoreState = {
  products: [
    {
      id: 1,
      name: 'Tai nghe Bluetooth AirBeat',
      sku: 'TB-1001',
      category: 'Âm thanh',
      price: 890000,
      stock: 24,
      status: 'Đang bán',
      description: 'Chống ồn chủ động',
    },
  ],
  orders: [
    {
      id: 'DH-1048',
      customer: 'Nguyễn Minh Anh',
      createdAt: '2026-12-26T08:30:00',
      itemCount: 1,
      total: 890000,
      status: 'Mới',
    },
  ],
  categories: [{ name: 'Âm thanh', description: '' }],
  cart: [],
};

describe('App', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function createApp(): Promise<ComponentFixture<App>> {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    http.expectOne('/api/state').flush(state);
    await TestBed.inject(InventoryService).initialized;
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('creates the application', async () => {
    const fixture = await createApp();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows dashboard metrics and data loaded from the backend', async () => {
    const fixture = await createApp();
    const content = fixture.nativeElement.textContent;
    expect(content).toContain('Tổng quan cửa hàng');
    expect(content).toContain('Tai nghe Bluetooth AirBeat');
    expect(content).toContain('Đơn đang xử lý');
  });
});
