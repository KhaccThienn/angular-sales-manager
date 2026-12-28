import { CurrencyPipe, DatePipe } from '@angular/common';
import { afterNextRender, Component, computed, inject, Injector, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { InventoryService } from './inventory.service';
import { Category, OrderStatus, Product, ProductInput, ProductStatus } from './models';

type AppView = 'dashboard' | 'categories' | 'products' | 'cart' | 'orders';

@Component({
  selector: 'app-root',
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly inventory = inject(InventoryService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly injector = inject(Injector);
  private trigger: HTMLElement | null = null;

  protected readonly activeView = signal<AppView>('dashboard');
  protected readonly searchTerm = signal('');
  protected readonly categoryFilter = signal('');
  protected readonly stockFilter = signal('all');
  protected readonly sortFilter = signal('recent');
  protected readonly selectedProductId = signal<number | null>(null);
  protected readonly editingCategory = signal<string | null>(null);
  protected readonly feedback = signal<{ text: string; error: boolean } | null>(null);
  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly products = this.inventory.products;
  protected readonly loading = this.inventory.loading;
  protected readonly connectionError = this.inventory.connectionError;
  protected readonly selectedProduct = computed(() =>
    this.products().find((product) => product.id === this.selectedProductId()),
  );
  protected readonly orders = this.inventory.orders;
  protected readonly orderStatuses: OrderStatus[] = [
    'Mới',
    'Đang xử lý',
    'Đang giao',
    'Hoàn thành',
    'Đã hủy',
  ];
  protected readonly productStatuses: ProductStatus[] = ['Đang bán', 'Sắp hết', 'Ngừng bán'];

  protected readonly categories = this.inventory.categories;
  protected readonly cartLines = this.inventory.cartLines;
  protected readonly cartCount = this.inventory.cartCount;
  protected readonly cartTotal = this.inventory.cartTotal;
  protected readonly categoryForm = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    description: ['', Validators.maxLength(240)],
  });
  protected readonly checkoutForm = this.formBuilder.nonNullable.group({
    customer: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    phone: ['', [Validators.required, Validators.pattern(/^\+?[0-9]{8,15}$/)]],
  });
  protected readonly attentionProducts = computed(() =>
    this.products()
      .slice()
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 4),
  );
  protected readonly filteredProducts = computed(() => {
    const search = this.searchTerm().trim().toLocaleLowerCase('vi');
    const category = this.categoryFilter();
    const availability = this.stockFilter();
    const products = this.products().filter((product) => {
      const matchesSearch =
        !search || `${product.name} ${product.sku}`.toLocaleLowerCase('vi').includes(search);
      const canBuy = this.canBuy(product);
      const matchesStock =
        availability === 'all' ||
        (availability === 'in' && canBuy) ||
        (availability === 'out' && !canBuy);
      return matchesSearch && matchesStock && (!category || product.category === category);
    });
    switch (this.sortFilter()) {
      case 'price-asc':
        return products.sort((left, right) => left.price - right.price);
      case 'price-desc':
        return products.sort((left, right) => right.price - left.price);
      case 'name':
        return products.sort((left, right) => left.name.localeCompare(right.name, 'vi'));
      default:
        return products;
    }
  });
  protected readonly inventoryValue = computed(() =>
    this.products().reduce((total, item) => total + item.price * item.stock, 0),
  );
  protected readonly lowStockCount = computed(
    () => this.products().filter((item) => item.stock > 0 && item.stock <= 10).length,
  );
  protected readonly activeOrderCount = computed(
    () => this.orders().filter((order) => !['Hoàn thành', 'Đã hủy'].includes(order.status)).length,
  );
  protected readonly completedRevenue = computed(() =>
    this.orders()
      .filter((order) => order.status === 'Hoàn thành')
      .reduce((total, order) => total + order.total, 0),
  );

  protected readonly productForm = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    sku: ['', [Validators.required, Validators.pattern(/^[A-Z0-9-]{3,20}$/)]],
    category: ['', [Validators.required, Validators.maxLength(50)]],
    price: [0, [Validators.required, Validators.min(1000)]],
    stock: [0, [Validators.required, Validators.min(0), Validators.max(100000)]],
    status: ['Đang bán' as ProductStatus, Validators.required],
    description: ['', Validators.maxLength(240)],
  });

  protected navigate(view: AppView): void {
    this.activeView.set(view);
    this.feedback.set(null);
    this.selectedProductId.set(null);
  }

  protected filterCategory(name: string): void {
    this.searchTerm.set('');
    this.stockFilter.set('all');
    this.categoryFilter.set(name);
    this.navigate('products');
  }

  protected productCount(category: string): number {
    return this.products().filter((item) => item.category === category).length;
  }

  protected editCategory(category?: Category): void {
    this.editingCategory.set(category?.name ?? null);
    this.categoryForm.reset({
      name: category?.name ?? '',
      description: category?.description ?? '',
    });
    this.feedback.set(null);
    if (category) {
      afterNextRender(() => document.getElementById('category-name')?.focus(), {
        injector: this.injector,
      });
    }
  }

  protected async saveCategory(): Promise<void> {
    const { name, description } = this.categoryForm.getRawValue();
    const previous = this.editingCategory();
    const error = await this.inventory.saveCategory(name, description, previous ?? undefined);
    if (!error) {
      if (previous && this.categoryFilter() === previous) this.categoryFilter.set(name.trim());
      this.editCategory();
    }
    this.announce(error, previous ? 'Đã cập nhật danh mục.' : 'Đã thêm danh mục.');
  }

  protected async removeCategory(name: string): Promise<void> {
    if (!globalThis.confirm(`Xóa danh mục “${name}”?`)) return;
    const error = await this.inventory.deleteCategory(name);
    if (!error) {
      if (this.categoryFilter() === name) this.categoryFilter.set('');
      if (this.editingCategory() === name) this.editCategory();
    }
    this.announce(error, 'Đã xóa danh mục.');
  }

  protected canBuy(product: Product): boolean {
    return product.stock > 0 && product.status !== 'Ngừng bán';
  }

  protected async addToCart(product: Product): Promise<void> {
    this.announce(await this.inventory.addToCart(product.id), `Đã thêm ${product.name} vào giỏ.`);
  }

  protected async updateQuantity(id: number, quantity: number): Promise<void> {
    this.announce(
      await this.inventory.setCartQuantity(id, quantity),
      quantity ? 'Đã cập nhật số lượng.' : 'Đã bỏ sản phẩm khỏi giỏ.',
    );
  }

  protected async updateQuantityInput(id: number, previous: number, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const error =
      input.valueAsNumber === 0
        ? 'Nhập số lượng từ 1 hoặc dùng nút Bỏ.'
        : await this.inventory.setCartQuantity(id, input.valueAsNumber);
    if (error) input.value = String(previous);
    this.announce(error, 'Đã cập nhật số lượng.');
  }

  protected async checkout(): Promise<void> {
    const { customer, phone } = this.checkoutForm.getRawValue();
    const { order, error } = await this.inventory.checkout(customer, phone);
    if (order) {
      this.checkoutForm.reset();
      this.navigate('orders');
    }
    this.announce(error ?? null, order ? `Đã tạo đơn ${order.id}.` : '');
  }

  private announce(error: string | null, success: string): void {
    this.feedback.set({ text: error ?? success, error: !!error });
  }
  protected updateSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }
  protected updateCategory(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value);
  }

  protected openCreateForm(): void {
    this.feedback.set(null);
    this.editingId.set(null);
    this.productForm.reset({
      name: '',
      sku: '',
      category: this.categoryFilter(),
      price: 0,
      stock: 0,
      status: 'Đang bán',
      description: '',
    });
    this.openForm();
  }

  protected openEditForm(product: Product): void {
    this.feedback.set(null);
    this.editingId.set(product.id);
    this.productForm.reset({
      name: product.name,
      sku: product.sku,
      category: product.category,
      price: product.price,
      stock: product.stock,
      status: product.status,
      description: product.description,
    });
    this.openForm();
  }

  private openForm(): void {
    this.trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.formOpen.set(true);
    afterNextRender(() => document.getElementById('product-name')?.focus(), {
      injector: this.injector,
    });
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    afterNextRender(
      () => {
        if (this.trigger?.isConnected) this.trigger.focus();
        else document.getElementById('products-title')?.focus();
        this.trigger = null;
      },
      { injector: this.injector },
    );
  }

  protected async saveProduct(): Promise<void> {
    this.productForm.markAllAsTouched();
    if (this.productForm.invalid) return;
    const value = this.productForm.getRawValue() as ProductInput;
    if (!value.category.trim() || value.name.trim().length < 3 || !Number.isInteger(value.stock)) {
      this.announce('Kiểm tra tên, danh mục và số lượng tồn kho.', '');
      return;
    }
    const editingId = this.editingId();
    if (this.products().some((item) => item.id !== editingId && item.sku === value.sku)) {
      this.announce('Mã SKU đã được sử dụng.', '');
      return;
    }
    const input = { ...value, name: value.name.trim() };
    const error =
      editingId === null
        ? await this.inventory.addProduct(input)
        : await this.inventory.updateProduct(editingId, input);
    this.announce(error, editingId === null ? 'Đã thêm sản phẩm.' : 'Đã cập nhật sản phẩm.');
    if (error) return;
    this.closeForm();
  }

  protected async deleteProduct(product: Product): Promise<void> {
    if (globalThis.confirm(`Xóa sản phẩm “${product.name}”?`)) {
      const error = await this.inventory.deleteProduct(product.id);
      this.announce(error, 'Đã xóa sản phẩm.');
    }
  }

  protected async changeOrderStatus(orderId: string, event: Event): Promise<void> {
    const control = event.target as HTMLSelectElement;
    const status = control.value as OrderStatus;
    if (status === 'Đã hủy' && !globalThis.confirm('Hủy đơn hàng này?')) {
      control.value = this.orders().find((order) => order.id === orderId)?.status ?? '';
      return;
    }
    const error = await this.inventory.updateOrderStatus(orderId, status);
    if (error) control.value = this.orders().find((order) => order.id === orderId)?.status ?? '';
    this.announce(error, 'Đã cập nhật trạng thái đơn.');
  }

  protected async resetDemoData(): Promise<void> {
    if (globalThis.confirm('Khôi phục toàn bộ dữ liệu mẫu?')) {
      this.announce(await this.inventory.resetDemoData(), 'Đã khôi phục dữ liệu mẫu.');
    }
  }

  protected statusClass(status: ProductStatus | OrderStatus): string {
    if (status === 'Đang bán' || status === 'Hoàn thành') return 'status-success';
    if (status === 'Sắp hết' || status === 'Đang xử lý') return 'status-warning';
    if (status === 'Mới') return 'status-info';
    if (status === 'Đang giao') return 'status-primary';
    return 'status-muted';
  }
}
