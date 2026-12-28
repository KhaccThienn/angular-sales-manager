export type ProductStatus = 'Đang bán' | 'Sắp hết' | 'Ngừng bán';

export type OrderStatus = 'Mới' | 'Đang xử lý' | 'Đang giao' | 'Hoàn thành' | 'Đã hủy';

export interface Product {
  id: number;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  status: ProductStatus;
  description: string;
}

export type ProductInput = Omit<Product, 'id'>;

export interface SalesOrder {
  id: string;
  customer: string;
  createdAt: string;
  itemCount: number;
  total: number;
  status: OrderStatus;
  phone?: string;
  lines?: OrderLine[];
}

export interface Category {
  name: string;
  description: string;
}

export interface CartEntry {
  productId: number;
  quantity: number;
}

export interface OrderLine extends CartEntry {
  name: string;
  sku: string;
  price: number;
}

export interface StoreState {
  products: Product[];
  orders: SalesOrder[];
  categories: Category[];
  cart: CartEntry[];
}
