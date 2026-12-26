import { computed, Injectable, signal } from '@angular/core';
import {
  CartEntry,
  Category,
  OrderLine,
  OrderStatus,
  Product,
  ProductInput,
  SalesOrder,
} from './models';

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

interface StoreState {
  products: Product[];
  orders: SalesOrder[];
  categories: Category[];
  cart: CartEntry[];
}

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly stateKey = 'storeflow-inventory-v2';
  private readonly initial = this.load<StoreState>(this.stateKey) ?? this.loadLegacyState();

  readonly products = signal(this.initial.products);
  readonly orders = signal(this.initial.orders);
  readonly categories = signal(this.initial.categories);
  private readonly cart = signal(this.initial.cart);
  readonly cartLines = computed(() => {
    const products = new Map(this.products().map((product) => [product.id, product]));
    return this.cart().map((entry) => {
      const product = products.get(entry.productId);
      return {
        ...entry,
        product,
        subtotal: (product?.price ?? 0) * entry.quantity,
        available: !!product && product.status !== 'Ngừng bán' && product.stock >= entry.quantity,
      };
    });
  });
  readonly cartCount = computed(() =>
    this.cart().reduce((count, entry) => count + entry.quantity, 0),
  );
  readonly cartTotal = computed(() =>
    this.cartLines().reduce((total, line) => total + line.subtotal, 0),
  );

  saveCategory(name: string, description: string, previous?: string): string | null {
    const label = name.trim();
    if (!label || label.length > 50 || description.length > 240)
      return 'Nhập tên danh mục từ 1 đến 50 ký tự và mô tả tối đa 240 ký tự.';
    if (this.categories().some((item) => item.name !== previous && this.sameName(item.name, label)))
      return 'Tên danh mục đã tồn tại.';

    const category = { name: label, description: description.trim() };
    this.categories.update((items) =>
      previous
        ? items.map((item) => (item.name === previous ? category : item))
        : [...items, category],
    );
    if (previous && previous !== label) {
      this.products.update((products) =>
        products.map((product) =>
          product.category === previous ? { ...product, category: label } : product,
        ),
      );
    }
    this.persist();
    return null;
  }

  deleteCategory(name: string): string | null {
    if (this.products().some((product) => product.category === name))
      return 'Chuyển sản phẩm sang danh mục khác trước khi xóa.';
    this.categories.update((items) => items.filter((item) => item.name !== name));
    this.persist();
    return null;
  }

  addToCart(productId: number): string | null {
    const quantity = this.cart().find((entry) => entry.productId === productId)?.quantity ?? 0;
    return this.setCartQuantity(productId, quantity + 1);
  }

  setCartQuantity(productId: number, quantity: number): string | null {
    if (!Number.isInteger(quantity) || quantity < 0) return 'Số lượng phải là số nguyên không âm.';
    const product = this.products().find((item) => item.id === productId);
    if (quantity && (!product || product.status === 'Ngừng bán' || quantity > product.stock))
      return 'Sản phẩm đã ngừng bán hoặc số lượng vượt tồn kho.';
    if (!quantity) {
      this.cart.update((items) => items.filter((entry) => entry.productId !== productId));
    } else if (this.cart().some((entry) => entry.productId === productId)) {
      this.cart.update((items) =>
        items.map((entry) => (entry.productId === productId ? { ...entry, quantity } : entry)),
      );
    } else {
      this.cart.update((items) => [...items, { productId, quantity }]);
    }
    this.persist();
    return null;
  }

  checkout(customer: string, phone: string): { order?: SalesOrder; error?: string } {
    const cart = this.cartLines();
    if (!cart.length || cart.some((line) => !line.available))
      return { error: 'Kiểm tra lại số lượng và các sản phẩm còn bán trong giỏ.' };
    if (
      customer.trim().length < 2 ||
      customer.trim().length > 100 ||
      !/^\+?[0-9]{8,15}$/.test(phone.trim())
    )
      return { error: 'Nhập tên khách hàng và số điện thoại hợp lệ.' };

    const quantities = new Map(cart.map((line) => [line.productId, line.quantity]));
    const lines: OrderLine[] = cart.flatMap(({ product, productId, quantity }) =>
      product
        ? [{ productId, quantity, name: product.name, sku: product.sku, price: product.price }]
        : [],
    );
    const order: SalesOrder = {
      id: 'DH-' + crypto.randomUUID().slice(0, 8).toUpperCase(),
      customer: customer.trim(),
      phone: phone.trim(),
      createdAt: new Date().toISOString(),
      itemCount: this.cartCount(),
      total: this.cartTotal(),
      status: 'Mới',
      lines,
    };
    this.products.update((products) =>
      products.map((product) => ({
        ...product,
        stock: product.stock - (quantities.get(product.id) ?? 0),
      })),
    );
    this.orders.update((orders) => [order, ...orders]);
    this.cart.set([]);
    this.persist();
    return { order };
  }

  private sameName(first: string, second: string): boolean {
    return first.toLocaleLowerCase('vi') === second.toLocaleLowerCase('vi');
  }

  private resolveCategory(rawName: string): string {
    const name = rawName.trim();
    const existing = this.categories().find((item) => this.sameName(item.name, name));
    if (existing) return existing.name;
    this.categories.update((items) => [...items, { name, description: '' }]);
    return name;
  }

  addProduct(input: ProductInput): void {
    const category = this.resolveCategory(input.category);
    const previousIds = this.orders().flatMap(
      (order) => order.lines?.map((line) => line.productId) ?? [],
    );
    const nextId = Math.max(0, ...this.products().map((product) => product.id), ...previousIds) + 1;
    this.products.update((products) => [{ id: nextId, ...input, category }, ...products]);
    this.persist();
  }

  updateProduct(id: number, input: ProductInput): void {
    const category = this.resolveCategory(input.category);
    this.products.update((products) =>
      products.map((product) => (product.id === id ? { id, ...input, category } : product)),
    );
    this.persist();
  }

  deleteProduct(id: number): void {
    this.cart.update((items) => items.filter((entry) => entry.productId !== id));
    this.products.update((products) => products.filter((product) => product.id !== id));
    this.persist();
  }

  updateOrderStatus(id: string, status: OrderStatus): string | null {
    const order = this.orders().find((item) => item.id === id);
    if (!order || order.status === status) return null;
    if (order.lines?.length && order.status === 'Đã hủy')
      return 'Đơn đã hủy và đã trả lại tồn kho. Hãy đặt đơn mới.';
    if (status === 'Đã hủy' && order.lines) {
      const quantities = new Map(order.lines.map((line) => [line.productId, line.quantity]));
      this.products.update((products) =>
        products.map((product) => ({
          ...product,
          stock: product.stock + (quantities.get(product.id) ?? 0),
        })),
      );
    }
    this.orders.update((orders) =>
      orders.map((order) => (order.id === id ? { ...order, status } : order)),
    );
    this.persist();
    return null;
  }

  resetDemoData(): void {
    this.products.set(structuredClone(DEMO_PRODUCTS));
    this.orders.set(structuredClone(DEMO_ORDERS));
    this.categories.set(
      [...new Set(DEMO_PRODUCTS.map((item) => item.category))].map((name) => ({
        name,
        description: '',
      })),
    );
    this.cart.set([]);
    this.persist();
  }

  private loadLegacyState(): StoreState {
    const products = this.load<Product[]>('storeflow-products') ?? structuredClone(DEMO_PRODUCTS);
    const categories = this.load<Category[]>('storeflow-categories') ?? [];
    const names = new Set(categories.map((category) => category.name));
    for (const product of products) {
      if (!names.has(product.category)) {
        categories.push({ name: product.category, description: '' });
        names.add(product.category);
      }
    }
    return {
      products,
      orders: this.load<SalesOrder[]>('storeflow-orders') ?? structuredClone(DEMO_ORDERS),
      categories,
      cart: this.load<CartEntry[]>('storeflow-cart') ?? [],
    };
  }

  private load<T>(key: string): T | null {
    try {
      const value = globalThis.localStorage?.getItem(key);
      return value ? (JSON.parse(value) as T) : null;
    } catch {
      return null;
    }
  }

  private persist(): void {
    try {
      globalThis.localStorage?.setItem(
        this.stateKey,
        JSON.stringify({
          products: this.products(),
          orders: this.orders(),
          categories: this.categories(),
          cart: this.cart(),
        } satisfies StoreState),
      );
    } catch {
      return;
    }
  }
}
