import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CartEntry, OrderStatus, ProductInput, SalesOrder, StoreState } from './models';

interface CheckoutResponse {
  state: StoreState;
  order: SalesOrder;
}

type ApiResult<T> = { value: T; error: null } | { value: null; error: string };

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);
  private readonly cart = signal<CartEntry[]>([]);

  readonly products = signal<StoreState['products']>([]);
  readonly orders = signal<StoreState['orders']>([]);
  readonly categories = signal<StoreState['categories']>([]);
  readonly loading = signal(true);
  readonly connectionError = signal<string | null>(null);
  readonly initialized = this.refresh();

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

  async refresh(): Promise<void> {
    this.loading.set(true);
    const result = await this.call<StoreState>('GET', '/api/state');
    if (result.value) {
      this.applyState(result.value);
      this.connectionError.set(null);
    } else {
      this.connectionError.set(result.error);
    }
    this.loading.set(false);
  }

  async saveCategory(name: string, description: string, previous?: string): Promise<string | null> {
    return this.updateState('POST', '/api/categories', { name, description, previous });
  }

  async deleteCategory(name: string): Promise<string | null> {
    return this.updateState('DELETE', `/api/categories/${encodeURIComponent(name)}`);
  }

  async addToCart(productId: number): Promise<string | null> {
    const quantity = this.cart().find((entry) => entry.productId === productId)?.quantity ?? 0;
    return this.setCartQuantity(productId, quantity + 1);
  }

  async setCartQuantity(productId: number, quantity: number): Promise<string | null> {
    return this.updateState('POST', `/api/cart/${productId}`, { quantity });
  }

  async checkout(customer: string, phone: string): Promise<{ order?: SalesOrder; error?: string }> {
    const result = await this.call<CheckoutResponse>('POST', '/api/orders', { customer, phone });
    if (!result.value) return { error: result.error };
    this.applyState(result.value.state);
    return { order: result.value.order };
  }

  async addProduct(input: ProductInput): Promise<string | null> {
    return this.updateState('POST', '/api/products', input);
  }

  async updateProduct(id: number, input: ProductInput): Promise<string | null> {
    return this.updateState('PUT', `/api/products/${id}`, input);
  }

  async deleteProduct(id: number): Promise<string | null> {
    return this.updateState('DELETE', `/api/products/${id}`);
  }

  async updateOrderStatus(id: string, status: OrderStatus): Promise<string | null> {
    return this.updateState('PATCH', `/api/orders/${encodeURIComponent(id)}/status`, { status });
  }

  async resetDemoData(): Promise<string | null> {
    return this.updateState('POST', '/api/reset');
  }

  private async updateState(method: string, url: string, body?: unknown): Promise<string | null> {
    const result = await this.call<StoreState>(method, url, body);
    if (!result.value) return result.error;
    this.applyState(result.value);
    return null;
  }

  private applyState(state: StoreState): void {
    this.products.set(state.products);
    this.orders.set(state.orders);
    this.categories.set(state.categories);
    this.cart.set(state.cart);
  }

  private async call<T>(method: string, url: string, body?: unknown): Promise<ApiResult<T>> {
    try {
      const value = await firstValueFrom(this.http.request<T>(method, url, { body }));
      return { value, error: null };
    } catch (error) {
      return { value: null, error: this.errorMessage(error) };
    }
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message = error.error?.error;
      if (typeof message === 'string') return message;
      if (error.status === 0) return 'Không kết nối được backend Node.js tại cổng 3000.';
    }
    return 'Không thể xử lý yêu cầu. Vui lòng thử lại.';
  }
}
