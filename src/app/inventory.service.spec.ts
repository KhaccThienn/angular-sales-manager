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
    expect(new InventoryService().orders().find((order) => order.id === 'DH-1048')?.status).toBe(
      'Đang giao',
    );
  });

  it('renames categories on products and refuses to delete a category in use', () => {
    expect(service.saveCategory('Thiết bị nghe', 'Loa và tai nghe', 'Âm thanh')).toBeNull();
    expect(service.products().find((product) => product.id === 1)?.category).toBe('Thiết bị nghe');
    expect(service.deleteCategory('Thiết bị nghe')).toContain('Chuyển sản phẩm');
    expect(new InventoryService().categories()).toContainEqual({
      name: 'Thiết bị nghe',
      description: 'Loa và tai nghe',
    });
  });

  it('checks out a persisted cart and returns inventory exactly once when canceled', () => {
    service.addToCart(1);
    service.setCartQuantity(1, 2);
    const restored = new InventoryService();
    const { order } = restored.checkout('Hà Thanh Mai', '0911223344');

    expect(order?.total).toBe(1780000);
    expect(order?.lines).toEqual([
      {
        productId: 1,
        name: 'Tai nghe Bluetooth AirBeat',
        sku: 'TB-1001',
        quantity: 2,
        price: 890000,
      },
    ]);
    const saved = new InventoryService();
    expect(saved.cartCount()).toBe(0);
    expect(saved.products().find((product) => product.id === 1)?.stock).toBe(22);
    expect(saved.updateOrderStatus(order!.id, 'Đã hủy')).toBeNull();
    expect(saved.updateOrderStatus(order!.id, 'Đã hủy')).toBeNull();
    expect(saved.products().find((product) => product.id === 1)?.stock).toBe(24);
    expect(saved.updateOrderStatus(order!.id, 'Mới')).toContain('Đơn đã hủy');
  });

  it('blocks checkout after inventory falls below the cart quantity', () => {
    const product = service.products()[0];
    service.setCartQuantity(product.id, 3);
    service.updateProduct(product.id, { ...product, stock: 1 });

    expect(service.checkout('Hà Thanh Mai', '0911223344').error).toContain('Kiểm tra lại');
    expect(service.orders()).toHaveLength(5);
    expect(service.cartCount()).toBe(3);
    expect(service.products()[0].stock).toBe(1);
  });
});
