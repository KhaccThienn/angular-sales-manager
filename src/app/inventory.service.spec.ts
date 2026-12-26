import { TestBed } from '@angular/core/testing';
import { InventoryService } from './inventory.service';

describe('InventoryService', () => {
  let service: InventoryService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    service = TestBed.inject(InventoryService);
  });

  it('loads demo data', () => {
    expect(service.products().length).toBe(5);
    expect(service.orders().length).toBe(5);
  });

  it('adds, updates and deletes a product', () => {
    service.addProduct({
      name: 'Loa Mini',
      sku: 'AT-9000',
      category: 'Âm thanh',
      price: 650000,
      stock: 12,
      status: 'Đang bán',
      description: 'Loa thử nghiệm.',
    });
    const added = service.products()[0];
    expect(added.name).toBe('Loa Mini');
    service.updateProduct(added.id, { ...added, name: 'Loa Mini Plus' });
    expect(service.products()[0].name).toBe('Loa Mini Plus');
    service.deleteProduct(added.id);
    expect(service.products().some((product) => product.id === added.id)).toBe(false);
  });

  it('persists order status changes', () => {
    service.updateOrderStatus('DH-1048', 'Đang giao');
    expect(service.orders().find((order) => order.id === 'DH-1048')?.status).toBe('Đang giao');
    expect(localStorage.getItem('storeflow-orders')).toContain('Đang giao');
  });
});
