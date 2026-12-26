import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { InventoryService } from './inventory.service';
import { OrderStatus, Product, ProductInput, ProductStatus } from './models';

type AppView = 'dashboard' | 'products' | 'orders';

@Component({
  selector: 'app-root',
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly inventory = inject(InventoryService);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly activeView = signal<AppView>('dashboard');
  protected readonly searchTerm = signal('');
  protected readonly categoryFilter = signal('Tất cả');
  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly products = this.inventory.products;
  protected readonly orders = this.inventory.orders;
  protected readonly orderStatuses: OrderStatus[] = [
    'Mới',
    'Đang xử lý',
    'Đang giao',
    'Hoàn thành',
    'Đã hủy',
  ];
  protected readonly productStatuses: ProductStatus[] = ['Đang bán', 'Sắp hết', 'Ngừng bán'];

  protected readonly categories = computed(() => [
    'Tất cả',
    ...new Set(this.products().map((product) => product.category)),
  ]);
  protected readonly attentionProducts = computed(() =>
    this.products()
      .slice()
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 4),
  );
  protected readonly filteredProducts = computed(() => {
    const search = this.searchTerm().trim().toLocaleLowerCase('vi');
    const category = this.categoryFilter();
    return this.products().filter((product) => {
      const matchesSearch =
        !search || `${product.name} ${product.sku}`.toLocaleLowerCase('vi').includes(search);
      return matchesSearch && (category === 'Tất cả' || product.category === category);
    });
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
  }
  protected updateSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }
  protected updateCategory(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value);
  }

  protected openCreateForm(): void {
    this.editingId.set(null);
    this.productForm.reset({
      name: '',
      sku: '',
      category: '',
      price: 0,
      stock: 0,
      status: 'Đang bán',
      description: '',
    });
    this.formOpen.set(true);
  }

  protected openEditForm(product: Product): void {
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
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
  }

  protected saveProduct(): void {
    this.productForm.markAllAsTouched();
    if (this.productForm.invalid) return;
    const value = this.productForm.getRawValue() as ProductInput;
    const editingId = this.editingId();
    if (editingId === null) this.inventory.addProduct(value);
    else this.inventory.updateProduct(editingId, value);
    this.closeForm();
  }

  protected deleteProduct(product: Product): void {
    if (globalThis.confirm(`Xóa sản phẩm “${product.name}”?`))
      this.inventory.deleteProduct(product.id);
  }

  protected changeOrderStatus(orderId: string, event: Event): void {
    this.inventory.updateOrderStatus(
      orderId,
      (event.target as HTMLSelectElement).value as OrderStatus,
    );
  }

  protected resetDemoData(): void {
    if (globalThis.confirm('Khôi phục toàn bộ dữ liệu mẫu?')) this.inventory.resetDemoData();
  }

  protected statusClass(status: ProductStatus | OrderStatus): string {
    if (status === 'Đang bán' || status === 'Hoàn thành') return 'status-success';
    if (status === 'Sắp hết' || status === 'Đang xử lý') return 'status-warning';
    if (status === 'Mới') return 'status-info';
    if (status === 'Đang giao') return 'status-primary';
    return 'status-muted';
  }
}
