import { Injectable, signal } from '@angular/core';
import { OrderStatus, Product, ProductInput, SalesOrder } from './models';

const DEMO_PRODUCTS: Product[] = [
  {
    id: 1,
    name: 'Tai nghe Bluetooth AirBeat',
    sku: 'TB-1001',
    category: 'Âm thanh',
    price: 890000,
    stock: 24,
    status: 'Đang bán',
    description: 'Chống ồn chủ động, pin 30 giờ.',
  },
  {
    id: 2,
    name: 'Bàn phím cơ KeyPro 75',
    sku: 'PK-2075',
    category: 'Phụ kiện',
    price: 1490000,
    stock: 8,
    status: 'Sắp hết',
    description: 'Layout 75%, switch linear, kết nối ba chế độ.',
  },
  {
    id: 3,
    name: 'Đèn bàn Lumi Flex',
    sku: 'GD-3012',
    category: 'Gia dụng',
    price: 540000,
    stock: 36,
    status: 'Đang bán',
    description: 'Ba mức sáng, sạc không dây tích hợp.',
  },
  {
    id: 4,
    name: 'Bình giữ nhiệt Daily 750',
    sku: 'GD-4018',
    category: 'Gia dụng',
    price: 320000,
    stock: 0,
    status: 'Ngừng bán',
    description: 'Thép không gỉ, dung tích 750 ml.',
  },
  {
    id: 5,
    name: 'Chuột không dây Swift',
    sku: 'PK-5022',
    category: 'Phụ kiện',
    price: 460000,
    stock: 17,
    status: 'Đang bán',
    description: 'Cảm biến 12.000 DPI, trọng lượng 68 g.',
  },
];

const DEMO_ORDERS: SalesOrder[] = [
  {
    id: 'DH-1048',
    customer: 'Nguyễn Minh Anh',
    createdAt: '2026-12-26T08:30:00',
    itemCount: 2,
    total: 2380000,
    status: 'Mới',
  },
  {
    id: 'DH-1047',
    customer: 'Trần Quốc Bảo',
    createdAt: '2026-12-25T15:10:00',
    itemCount: 1,
    total: 890000,
    status: 'Đang xử lý',
  },
  {
    id: 'DH-1046',
    customer: 'Lê Hoài Phương',
    createdAt: '2026-12-25T10:45:00',
    itemCount: 3,
    total: 1870000,
    status: 'Đang giao',
  },
  {
    id: 'DH-1045',
    customer: 'Phạm Gia Hân',
    createdAt: '2026-12-24T16:20:00',
    itemCount: 2,
    total: 1000000,
    status: 'Hoàn thành',
  },
  {
    id: 'DH-1044',
    customer: 'Đỗ Thành Nam',
    createdAt: '2026-12-24T09:15:00',
    itemCount: 1,
    total: 1490000,
    status: 'Đã hủy',
  },
];

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly productKey = 'storeflow-products';
  private readonly orderKey = 'storeflow-orders';

  readonly products = signal<Product[]>(this.load(this.productKey, DEMO_PRODUCTS));
  readonly orders = signal<SalesOrder[]>(this.load(this.orderKey, DEMO_ORDERS));

  addProduct(input: ProductInput): void {
    const nextId = Math.max(0, ...this.products().map((product) => product.id)) + 1;
    this.products.update((products) => [{ id: nextId, ...input }, ...products]);
    this.persistProducts();
  }

  updateProduct(id: number, input: ProductInput): void {
    this.products.update((products) =>
      products.map((product) => (product.id === id ? { id, ...input } : product)),
    );
    this.persistProducts();
  }

  deleteProduct(id: number): void {
    this.products.update((products) => products.filter((product) => product.id !== id));
    this.persistProducts();
  }

  updateOrderStatus(id: string, status: OrderStatus): void {
    this.orders.update((orders) =>
      orders.map((order) => (order.id === id ? { ...order, status } : order)),
    );
    this.persistOrders();
  }

  resetDemoData(): void {
    this.products.set(structuredClone(DEMO_PRODUCTS));
    this.orders.set(structuredClone(DEMO_ORDERS));
    this.persistProducts();
    this.persistOrders();
  }

  private load<T>(key: string, fallback: T[]): T[] {
    try {
      const value = globalThis.localStorage?.getItem(key);
      return value ? (JSON.parse(value) as T[]) : structuredClone(fallback);
    } catch {
      return structuredClone(fallback);
    }
  }

  private persistProducts(): void {
    this.persist(this.productKey, this.products());
  }
  private persistOrders(): void {
    this.persist(this.orderKey, this.orders());
  }

  private persist<T>(key: string, value: T): void {
    try {
      globalThis.localStorage?.setItem(key, JSON.stringify(value));
    } catch {
      return;
    }
  }
}
