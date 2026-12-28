import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { InventoryService } from './inventory.service';
import { ProductInput, StoreState } from './models';

const initialState: StoreState = {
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
  orders: [],
  categories: [{ name: 'Âm thanh', description: '' }],
  cart: [],
};

describe('InventoryService', () => {
  let service: InventoryService;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(InventoryService);
    http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/state').flush(initialState);
    await service.initialized;
  });

  afterEach(() => http.verify());

  it('loads state from the Node API', () => {
    expect(service.products()[0].name).toBe('Tai nghe Bluetooth AirBeat');
    expect(service.categories()).toEqual(initialState.categories);
    expect(service.loading()).toBe(false);
  });

  it('sends product changes and applies the returned server state', async () => {
    const input: ProductInput = {
      name: 'Loa Mini',
      sku: 'AT-9000',
      category: 'Âm thanh',
      price: 650000,
      stock: 12,
      status: 'Đang bán',
      description: 'Loa thử nghiệm.',
    };
    const updated: StoreState = {
      ...initialState,
      products: [{ id: 2, ...input }, ...initialState.products],
    };

    const operation = service.addProduct(input);
    const request = http.expectOne('/api/products');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(input);
    request.flush(updated);

    expect(await operation).toBeNull();
    expect(service.products()[0].name).toBe('Loa Mini');
  });

  it('surfaces backend business errors without changing local state', async () => {
    const operation = service.deleteCategory('Âm thanh');
    http
      .expectOne('/api/categories/%C3%82m%20thanh')
      .flush(
        { error: 'Chuyển sản phẩm sang danh mục khác trước khi xóa.' },
        { status: 409, statusText: 'Conflict' },
      );

    expect(await operation).toContain('Chuyển sản phẩm');
    expect(service.categories()).toEqual(initialState.categories);
  });

  it('applies checkout state and returns the order', async () => {
    const order = {
      id: 'DH-TEST',
      customer: 'Hà Thanh Mai',
      phone: '0911223344',
      createdAt: '2026-12-28T10:00:00.000Z',
      itemCount: 1,
      total: 890000,
      status: 'Mới' as const,
      lines: [],
    };
    const operation = service.checkout(order.customer, order.phone);
    const request = http.expectOne('/api/orders');
    expect(request.request.body).toEqual({ customer: order.customer, phone: order.phone });
    request.flush({ state: { ...initialState, orders: [order] }, order });

    expect((await operation).order?.id).toBe('DH-TEST');
    expect(service.orders()[0].id).toBe('DH-TEST');
  });
});
